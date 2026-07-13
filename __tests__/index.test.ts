import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { test } from "vitest";

import {
  NVIDIA_API_KEY_ENV,
  NVIDIA_BASE_URL,
  NVIDIA_EXPOSED_MODELS,
  NVIDIA_MIN_TEMPERATURE,
  NVIDIA_STATIC_CONTEXT_WINDOW,
  NVIDIA_STATIC_MAX_TOKENS,
  buildNvidiaProviderConfig,
  clampNvidiaTemperature,
  createNvidiaStreamSimple,
} from "../src/core";

const indexPath = join(
  dirname(fileURLToPath(import.meta.url)),
  "..",
  "src",
  "index.ts",
);

const noopStream = (() => ({}) as never) as never;
const EXPECTED_MODEL_IDS = [
  "openai/gpt-oss-120b",
  "z-ai/glm-5.1",
  "deepseek-ai/deepseek-v3.2",
  "minimaxai/minimax-m2.7",
  "qwen/qwen3-next-80b-a3b-instruct",
  "meta/llama-3.3-70b-instruct",
];

function buildConfig() {
  return buildNvidiaProviderConfig(noopStream);
}

function createTestModel(id = "openai/gpt-oss-120b") {
  return {
    id,
    name: `Test model ${id}`,
    provider: "nvidia-custom",
    api: "openai-completions" as const,
    baseUrl: "https://example.invalid/v1",
    reasoning: false,
    input: ["text"] as Array<"text" | "image">,
    cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 },
    contextWindow: 1,
    maxTokens: 1,
    compat: {
      maxTokensField: "max_tokens" as const,
      supportsDeveloperRole: true,
    },
  };
}

function createCapturedInvocationRecorder() {
  let capturedOptions: Record<string, unknown> | undefined;

  return {
    baseStream(
      _model: unknown,
      _context: unknown,
      options?: Record<string, unknown>,
    ) {
      capturedOptions = options;
      return {
        push() {},
        end() {},
      } as never;
    },
    getCapturedOptions() {
      return capturedOptions;
    },
  };
}

async function invokeCapturedOnPayload(
  capturedOptions: Record<string, unknown> | undefined,
  payload: Record<string, unknown>,
): Promise<Record<string, unknown>> {
  const transformedPayload = await (
    capturedOptions?.onPayload as
      | ((payload: unknown) => unknown | Promise<unknown>)
      | undefined
  )?.(payload);
  return transformedPayload && typeof transformedPayload === "object"
    ? (transformedPayload as Record<string, unknown>)
    : payload;
}

test("index extension registers nvidia-custom provider", () => {
  const source = readFileSync(indexPath, "utf-8");
  assert.match(source, /registerProvider\([\s\S]*"nvidia-custom"/);
});

test("buildNvidiaProviderConfig returns curated static NVIDIA model catalog", () => {
  const config = buildConfig();

  assert.equal(config.api, "openai-completions");
  assert.equal(config.baseUrl, NVIDIA_BASE_URL);
  assert.equal(config.apiKey, `$${NVIDIA_API_KEY_ENV}`);
  assert.deepEqual(
    config.models.map((model) => model.id),
    EXPECTED_MODEL_IDS,
  );
});

test("exposed model templates match curated catalog ids", () => {
  assert.deepEqual(
    NVIDIA_EXPOSED_MODELS.map((model) => model.id),
    EXPECTED_MODEL_IDS,
  );
});

test("curated models use conservative text-only metadata and NVIDIA compat defaults", () => {
  const config = buildConfig();

  for (const model of config.models) {
    assert.equal(model.reasoning, false);
    assert.deepEqual(model.input, ["text"]);
    assert.equal(model.contextWindow, NVIDIA_STATIC_CONTEXT_WINDOW);
    assert.equal(model.maxTokens, NVIDIA_STATIC_MAX_TOKENS);
    assert.equal(model.compat.maxTokensField, "max_tokens");
  }
});

test("minimax disables developer role while other curated models keep it", () => {
  const config = buildConfig();
  const minimax = config.models.find(
    (model) => model.id === "minimaxai/minimax-m2.7",
  );
  const glm = config.models.find((model) => model.id === "z-ai/glm-5.1");

  assert.equal(minimax?.compat.supportsDeveloperRole, false);
  assert.equal(glm?.compat.supportsDeveloperRole, true);
});

test("clampNvidiaTemperature raises non-positive temperature to NVIDIA minimum", () => {
  const payload: Record<string, unknown> = { temperature: 0 };

  clampNvidiaTemperature(payload);

  assert.equal(payload.temperature, NVIDIA_MIN_TEMPERATURE);
});

test("createNvidiaStreamSimple preserves caller payload hook and clamps temperature", async () => {
  const recorder = createCapturedInvocationRecorder();
  const streamSimple = createNvidiaStreamSimple(recorder.baseStream as never);

  let callerOnPayloadSeen = false;
  streamSimple(
    createTestModel(),
    { messages: [] },
    {
      onPayload(payload) {
        callerOnPayloadSeen = true;
        (payload as Record<string, unknown>).fromCaller = true;
      },
    },
  );

  const payload = await invokeCapturedOnPayload(recorder.getCapturedOptions(), {
    temperature: 0,
  });

  assert.equal(callerOnPayloadSeen, true);
  assert.equal(payload.fromCaller, true);
  assert.equal(payload.temperature, NVIDIA_MIN_TEMPERATURE);
});

test("createNvidiaStreamSimple clamps replacement payload returned by caller hook", async () => {
  const recorder = createCapturedInvocationRecorder();
  const streamSimple = createNvidiaStreamSimple(recorder.baseStream as never);

  streamSimple(
    createTestModel(),
    { messages: [] },
    {
      onPayload() {
        return { temperature: 0, replacement: true };
      },
    },
  );

  const payload = await invokeCapturedOnPayload(recorder.getCapturedOptions(), {
    temperature: 1,
  });

  assert.equal(payload.replacement, true);
  assert.equal(payload.temperature, NVIDIA_MIN_TEMPERATURE);
});

test("createNvidiaStreamSimple leaves positive temperatures alone", async () => {
  const recorder = createCapturedInvocationRecorder();
  const streamSimple = createNvidiaStreamSimple(recorder.baseStream as never);

  streamSimple(createTestModel(), { messages: [] }, {});

  const payload = await invokeCapturedOnPayload(recorder.getCapturedOptions(), {
    temperature: 0.42,
  });

  assert.equal(payload.temperature, 0.42);
});
