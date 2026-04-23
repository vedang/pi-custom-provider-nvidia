import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { test } from "vitest";

import {
  NVIDIA_API_KEY_ENV,
  NVIDIA_BASE_URL,
  NVIDIA_CANDIDATE_MODELS,
  NVIDIA_MIN_TEMPERATURE,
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

const providerInput = {
  streamSimple: (() => ({}) as never) as never,
};

function buildConfig() {
  return buildNvidiaProviderConfig(providerInput);
}

function createTestModel(id = "openai/gpt-oss-20b") {
  return {
    id,
    name: `Test model ${id}`,
    provider: "nvidia-custom",
    api: "openai-completions",
    baseUrl: "https://example.invalid/v1",
    apiKey: "placeholder-key",
    reasoning: true,
    input: ["text"] as Array<"text" | "image">,
    cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 },
    contextWindow: 1,
    maxTokens: 1,
  };
}

function createCapturedInvocationRecorder() {
  let capturedOptions: Record<string, unknown> | undefined;
  const baseStream = (
    _model: unknown,
    _context: unknown,
    options?: Record<string, unknown>,
  ) => {
    capturedOptions = options;
    return {
      push() {},
      end() {},
    } as never;
  };
  return {
    baseStream,
    getCapturedOptions: () => capturedOptions,
  };
}

function invokeCapturedOnPayload(
  capturedOptions: Record<string, unknown> | undefined,
  payload: Record<string, unknown>,
): Record<string, unknown> {
  (capturedOptions?.onPayload as ((payload: unknown) => void) | undefined)?.(
    payload,
  );
  return payload;
}

test("index extension registers nvidia-custom provider", () => {
  const source = readFileSync(indexPath, "utf-8");
  assert.match(source, /registerProvider\([\s\S]*"nvidia-custom"/);
});

test("buildNvidiaProviderConfig returns OpenAI-compatible NVIDIA scaffold config", () => {
  const config = buildConfig();

  assert.equal(config.api, "openai-completions");
  assert.equal(config.baseUrl, NVIDIA_BASE_URL);
  assert.equal(config.apiKey, NVIDIA_API_KEY_ENV);
  assert.deepEqual(config.models, []);
});

test("candidate model list includes tweet-mentioned and verified starter models", () => {
  const ids = new Set(NVIDIA_CANDIDATE_MODELS.map((model) => model.id));

  for (const id of [
    "minimaxai/minimax-m2.7",
    "z-ai/glm-5.1",
    "moonshotai/kimi-k2.5",
    "deepseek-ai/deepseek-v3.2",
    "openai/gpt-oss-120b",
    "openai/gpt-oss-20b",
    "sarvamai/sarvam-m",
    "meta/llama-3.2-11b-vision-instruct",
  ]) {
    assert.equal(ids.has(id), true, `missing candidate model ${id}`);
  }
});

test("candidate vision model advertises image input", () => {
  const model = NVIDIA_CANDIDATE_MODELS.find(
    (candidate) => candidate.id === "meta/llama-3.2-11b-vision-instruct",
  );

  assert.deepEqual(model?.input, ["text", "image"]);
});

test("clampNvidiaTemperature raises non-positive temperature to NVIDIA minimum", () => {
  const payload: Record<string, unknown> = { temperature: 0 };

  clampNvidiaTemperature(payload);

  assert.equal(payload.temperature, NVIDIA_MIN_TEMPERATURE);
});

test("createNvidiaStreamSimple preserves caller payload hook and clamps temperature", () => {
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

  const payload = invokeCapturedOnPayload(recorder.getCapturedOptions(), {
    temperature: 0,
  });

  assert.equal(callerOnPayloadSeen, true);
  assert.equal(payload.fromCaller, true);
  assert.equal(payload.temperature, NVIDIA_MIN_TEMPERATURE);
});

test("createNvidiaStreamSimple leaves positive temperatures alone", () => {
  const recorder = createCapturedInvocationRecorder();
  const streamSimple = createNvidiaStreamSimple(recorder.baseStream as never);

  streamSimple(createTestModel(), { messages: [] }, {});

  const payload = invokeCapturedOnPayload(recorder.getCapturedOptions(), {
    temperature: 0.42,
  });

  assert.equal(payload.temperature, 0.42);
});
