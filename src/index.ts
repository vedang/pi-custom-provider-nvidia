import {
  type Model,
  type SimpleStreamOptions,
  streamSimpleOpenAICompletions,
} from "@mariozechner/pi-ai";
import type { ExtensionAPI } from "@mariozechner/pi-coding-agent";
import {
  type NvidiaStreamSimple,
  buildNvidiaProviderConfig,
  createNvidiaStreamSimple,
} from "./core.js";

const streamSimpleViaOpenAICompletions: NvidiaStreamSimple = (
  model,
  context,
  options,
) => {
  return streamSimpleOpenAICompletions(
    model as Model<"openai-completions">,
    context,
    options as SimpleStreamOptions,
  );
};

export default function nvidiaCustomExtension(pi: ExtensionAPI): void {
  const streamSimple = createNvidiaStreamSimple(
    streamSimpleViaOpenAICompletions,
  );
  pi.registerProvider(
    "nvidia-custom",
    buildNvidiaProviderConfig({ streamSimple }),
  );
}
