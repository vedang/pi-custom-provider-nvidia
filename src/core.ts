import type {
  Api,
  SimpleStreamOptions,
  StreamFunction,
} from "@mariozechner/pi-ai";

export const NVIDIA_BASE_URL = "https://integrate.api.nvidia.com/v1";
export const NVIDIA_API_KEY_ENV = "NVIDIA_API_KEY";
export const NVIDIA_MIN_TEMPERATURE = 0.01;

type NvidiaStreamSimple = StreamFunction<Api, SimpleStreamOptions>;

export const NVIDIA_CANDIDATE_MODELS = [
  {
    id: "minimaxai/minimax-m2.7",
    name: "MiniMax M2.7",
    reasoning: true,
    input: ["text"],
    notes: "Tweet-mentioned model; metadata still needs validation.",
  },
  {
    id: "z-ai/glm-5.1",
    name: "GLM 5.1",
    reasoning: true,
    input: ["text"],
    notes: "Tweet-mentioned model; metadata still needs validation.",
  },
  {
    id: "moonshotai/kimi-k2.5",
    name: "Kimi K2.5",
    reasoning: true,
    input: ["text"],
    notes: "Tweet-mentioned model; metadata still needs validation.",
  },
  {
    id: "deepseek-ai/deepseek-v3.2",
    name: "DeepSeek V3.2",
    reasoning: true,
    input: ["text"],
    notes: "Tweet-mentioned model; metadata still needs validation.",
  },
  {
    id: "openai/gpt-oss-120b",
    name: "GPT-OSS 120B",
    reasoning: true,
    input: ["text"],
    notes: "Tweet-mentioned model; metadata still needs validation.",
  },
  {
    id: "openai/gpt-oss-20b",
    name: "GPT-OSS 20B",
    reasoning: true,
    input: ["text"],
    notes:
      "Live endpoint verified to support OpenAI-style tool calling on NVIDIA NIM.",
  },
  {
    id: "sarvamai/sarvam-m",
    name: "Sarvam-M",
    reasoning: true,
    input: ["text"],
    notes: "Tweet-mentioned model; metadata still needs validation.",
  },
  {
    id: "meta/llama-3.2-11b-vision-instruct",
    name: "Llama 3.2 11B Vision",
    reasoning: false,
    input: ["text", "image"],
    notes:
      "Live `/v1/models` entry exists; multimodal behavior still needs validation.",
  },
] satisfies Array<{
  id: string;
  name: string;
  reasoning: boolean;
  input: Array<"text" | "image">;
  notes: string;
}>;

export function buildNvidiaProviderConfig(streamSimple: NvidiaStreamSimple) {
  return {
    baseUrl: NVIDIA_BASE_URL,
    apiKey: NVIDIA_API_KEY_ENV,
    api: "openai-completions" as const,
    streamSimple,
    models: [],
  };
}

export function clampNvidiaTemperature(
  payload: Record<string, unknown>,
  minimum = NVIDIA_MIN_TEMPERATURE,
): void {
  const value = payload.temperature;
  if (typeof value === "number" && Number.isFinite(value) && value <= 0) {
    payload.temperature = minimum;
  }
}

export function createNvidiaStreamSimple(
  baseStreamSimple: NvidiaStreamSimple,
): NvidiaStreamSimple {
  return (model, context, options) =>
    baseStreamSimple(model, context, {
      ...options,
      onPayload(payload, payloadModel) {
        options?.onPayload?.(payload, payloadModel);
        if (payload && typeof payload === "object") {
          clampNvidiaTemperature(payload as Record<string, unknown>);
        }
      },
    });
}
