import assert from "node:assert/strict";

import type { AssistantMessage, Model } from "@mariozechner/pi-ai";
import { streamSimpleOpenAICompletions } from "@mariozechner/pi-ai";
import { describe, test } from "vitest";

import {
  NVIDIA_API_KEY_ENV,
  buildNvidiaProviderConfig,
  createNvidiaStreamSimple,
} from "../../src/core";

const apiKey = process.env[NVIDIA_API_KEY_ENV];
const runFullSweep = process.env.NVIDIA_LIVE_FULL === "1";
const smokeModelIds = new Set([
  "openai/gpt-oss-120b",
  "qwen/qwen3-next-80b-a3b-instruct",
  "meta/llama-3.3-70b-instruct",
]);
const toolSchema = {
  type: "object",
  properties: {
    value: { type: "string" },
  },
  required: ["value"],
} as never;
const tools = [
  {
    name: "emit_result",
    description: "Emit test result",
    parameters: toolSchema,
  },
];

const providerConfig = buildNvidiaProviderConfig(
  createNvidiaStreamSimple((model, context, options) =>
    streamSimpleOpenAICompletions(
      model as Model<"openai-completions">,
      context,
      options,
    ),
  ),
);
const models = providerConfig.models.map((model) => ({
  ...model,
  api: providerConfig.api,
  provider: "nvidia-custom",
  apiKey: apiKey ?? model.apiKey,
}));
const testModels = runFullSweep
  ? models
  : models.filter((model) => smokeModelIds.has(model.id));

function userMessage(content: string) {
  return {
    role: "user" as const,
    content,
    timestamp: Date.now(),
  };
}

function toolResultMessage(toolCallId: string, toolName: string) {
  return {
    role: "toolResult" as const,
    toolCallId,
    toolName,
    content: [{ type: "text" as const, text: '{"value":"ok"}' }],
    isError: false,
    timestamp: Date.now(),
  };
}

function textFromMessage(message: AssistantMessage): string {
  return message.content
    .flatMap((content) => (content.type === "text" ? [content.text] : []))
    .join("")
    .trim();
}

async function consumeStream(
  stream: ReturnType<typeof providerConfig.streamSimple>,
) {
  let doneMessage: AssistantMessage | undefined;

  for await (const event of stream) {
    if (event.type === "error") {
      throw new Error(event.error.errorMessage ?? "stream failed");
    }
    if (event.type === "done") {
      doneMessage = event.message;
    }
  }

  assert.ok(doneMessage, "expected stream to finish with a message");
  return doneMessage;
}

describe.skipIf(!apiKey)("NVIDIA live provider catalog", () => {
  test("smoke subset is non-empty", () => {
    assert.notEqual(testModels.length, 0);
  });

  test.each(testModels)("%s basic text generation", async (model) => {
    const message = await consumeStream(
      providerConfig.streamSimple(
        model,
        {
          systemPrompt: "You are terse. Reply with exactly ok.",
          messages: [userMessage("Reply with exactly ok")],
        },
        {
          apiKey,
          temperature: 0.01,
          maxTokens: 64,
        },
      ),
    );

    assert.match(textFromMessage(message).toLowerCase(), /ok/);
  });

  test.each(testModels)("%s tool roundtrip", async (model) => {
    const prompt =
      "Call tool emit_result with value ok. Do not answer directly.";
    const firstMessage = await consumeStream(
      providerConfig.streamSimple(
        model,
        {
          systemPrompt: "You are a tool-use test harness.",
          messages: [userMessage(prompt)],
          tools,
        },
        {
          apiKey,
          temperature: 0.01,
          maxTokens: 64,
        },
      ),
    );
    const toolCall = firstMessage.content.find(
      (content) => content.type === "toolCall",
    );

    assert.ok(toolCall, `expected ${model.id} to emit a tool call`);

    const secondMessage = await consumeStream(
      providerConfig.streamSimple(
        model,
        {
          systemPrompt: "You are a tool-use test harness.",
          messages: [
            userMessage(prompt),
            firstMessage,
            toolResultMessage(toolCall.id, toolCall.name),
          ],
          tools,
        },
        {
          apiKey,
          temperature: 0.01,
          maxTokens: 64,
        },
      ),
    );

    assert.notEqual(
      textFromMessage(secondMessage).length,
      0,
      `expected ${model.id} to produce a final text response after tool result`,
    );
  });

  test("temperature 0 is clamped by provider wrapper", async () => {
    const model = testModels[0];
    const message = await consumeStream(
      providerConfig.streamSimple(
        model,
        {
          systemPrompt: "You are terse. Reply with exactly ok.",
          messages: [userMessage("Reply with exactly ok")],
        },
        {
          apiKey,
          temperature: 0,
          maxTokens: 64,
        },
      ),
    );

    assert.match(textFromMessage(message).toLowerCase(), /ok/);
  });
});
