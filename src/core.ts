import type {
  Api,
  AssistantMessageEventStream,
  Context,
  Model,
  SimpleStreamOptions,
} from "@mariozechner/pi-ai";

export const NVIDIA_BASE_URL = "https://integrate.api.nvidia.com/v1";
export const NVIDIA_API_KEY_ENV = "NVIDIA_API_KEY";
export const NVIDIA_MIN_TEMPERATURE = 0.01;

export interface NvidiaSimpleOptions
  extends Omit<SimpleStreamOptions, "onPayload"> {
  apiKey?: string;
  onPayload?: (payload: unknown, model: Model<Api>) => unknown;
}

export type NvidiaStreamSimple = (
  model: Model<Api>,
  context: Context,
  options?: NvidiaSimpleOptions,
) => AssistantMessageEventStream;

interface NvidiaProviderConfigInput {
  streamSimple: NvidiaStreamSimple;
}

type NvidiaCandidateModel = {
  id: string;
  name: string;
  reasoning: boolean;
  input: Array<"text" | "image">;
  notes: string;
};

interface NvidiaProviderModelConfig {
  id: string;
  name: string;
  reasoning: boolean;
  input: Array<"text" | "image">;
  cost: {
    input: number;
    output: number;
    cacheRead: number;
    cacheWrite: number;
  };
  contextWindow: number;
  maxTokens: number;
  compat: {
    supportsDeveloperRole: false;
    maxTokensField: "max_tokens";
  };
  baseUrl: string;
  apiKey: string;
}

interface NvidiaProviderConfig {
  baseUrl: string;
  apiKey: string;
  api: "openai-completions";
  streamSimple: NvidiaStreamSimple;
  models: NvidiaProviderModelConfig[];
}

export const NVIDIA_CANDIDATE_MODELS: NvidiaCandidateModel[] = [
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
];

export function buildNvidiaProviderConfig(
  input: NvidiaProviderConfigInput,
): NvidiaProviderConfig {
  return {
    baseUrl: NVIDIA_BASE_URL,
    apiKey: NVIDIA_API_KEY_ENV,
    api: "openai-completions",
    streamSimple: input.streamSimple,
    models: [],
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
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
  return (model, context, options) => {
    const callerOnPayload = options?.onPayload;
    const wrappedOptions: NvidiaSimpleOptions = {
      ...options,
      onPayload(payload, payloadModel) {
        callerOnPayload?.(payload, payloadModel);
        if (isRecord(payload)) {
          clampNvidiaTemperature(payload);
        }
      },
    };

    return baseStreamSimple(model, context, wrappedOptions);
  };
}
