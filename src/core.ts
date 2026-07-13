import type {
  Api,
  Model,
  SimpleStreamOptions,
  StreamFunction,
} from "@earendil-works/pi-ai";

export const NVIDIA_BASE_URL = "https://integrate.api.nvidia.com/v1";
export const NVIDIA_API_KEY_ENV = "NVIDIA_API_KEY";
export const NVIDIA_MIN_TEMPERATURE = 0.01;
export const NVIDIA_STATIC_CONTEXT_WINDOW = 131_072;
export const NVIDIA_STATIC_MAX_TOKENS = 8_192;

type OpenAICompletionsStreamSimple = StreamFunction<
  "openai-completions",
  SimpleStreamOptions
>;
type NvidiaStreamSimple = StreamFunction<Api, SimpleStreamOptions>;

type NvidiaModelTemplate = {
  id: string;
  name: string;
  providerFamily: string;
  compat: {
    supportsDeveloperRole: boolean;
    maxTokensField: "max_tokens";
  };
};

const SHARED_MODEL_DEFAULTS = {
  reasoning: false,
  input: ["text"] as ["text"],
  cost: {
    input: 0,
    output: 0,
    cacheRead: 0,
    cacheWrite: 0,
  },
  contextWindow: NVIDIA_STATIC_CONTEXT_WINDOW,
  maxTokens: NVIDIA_STATIC_MAX_TOKENS,
};

export const NVIDIA_EXPOSED_MODELS = [
  {
    id: "openai/gpt-oss-120b",
    name: "GPT-OSS 120B",
    providerFamily: "OpenAI",
    compat: {
      supportsDeveloperRole: true,
      maxTokensField: "max_tokens",
    },
  },
  {
    id: "z-ai/glm-5.1",
    name: "GLM 5.1",
    providerFamily: "Z.AI",
    compat: {
      supportsDeveloperRole: true,
      maxTokensField: "max_tokens",
    },
  },
  {
    id: "deepseek-ai/deepseek-v3.2",
    name: "DeepSeek V3.2",
    providerFamily: "DeepSeek",
    compat: {
      supportsDeveloperRole: true,
      maxTokensField: "max_tokens",
    },
  },
  {
    id: "minimaxai/minimax-m2.7",
    name: "MiniMax M2.7",
    providerFamily: "MiniMax",
    compat: {
      supportsDeveloperRole: false,
      maxTokensField: "max_tokens",
    },
  },
  {
    id: "qwen/qwen3-next-80b-a3b-instruct",
    name: "Qwen3 Next 80B",
    providerFamily: "Qwen",
    compat: {
      supportsDeveloperRole: true,
      maxTokensField: "max_tokens",
    },
  },
  {
    id: "meta/llama-3.3-70b-instruct",
    name: "Llama 3.3 70B",
    providerFamily: "Meta",
    compat: {
      supportsDeveloperRole: true,
      maxTokensField: "max_tokens",
    },
  },
] satisfies NvidiaModelTemplate[];

function materializeNvidiaModels() {
  return NVIDIA_EXPOSED_MODELS.map(
    ({ providerFamily: _providerFamily, ...model }) => ({
      ...SHARED_MODEL_DEFAULTS,
      ...model,
      baseUrl: NVIDIA_BASE_URL,
    }),
  );
}

export function buildNvidiaProviderConfig(streamSimple: NvidiaStreamSimple) {
  return {
    baseUrl: NVIDIA_BASE_URL,
    apiKey: `$${NVIDIA_API_KEY_ENV}`,
    api: "openai-completions" as const,
    streamSimple,
    models: materializeNvidiaModels(),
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
  baseStreamSimple: OpenAICompletionsStreamSimple,
): NvidiaStreamSimple {
  return (model, context, options) =>
    // ProviderConfig types this callback generically, but this provider only
    // registers models with the openai-completions API.
    baseStreamSimple(model as Model<"openai-completions">, context, {
      ...options,
      async onPayload(payload, payloadModel) {
        const transformedPayload = await options?.onPayload?.(
          payload,
          payloadModel,
        );
        const payloadToClamp =
          transformedPayload === undefined ? payload : transformedPayload;
        if (payloadToClamp && typeof payloadToClamp === "object") {
          clampNvidiaTemperature(payloadToClamp as Record<string, unknown>);
        }
        return transformedPayload;
      },
    });
}
