import { type Model, streamSimpleOpenAICompletions } from "@mariozechner/pi-ai";
import type { ExtensionAPI } from "@mariozechner/pi-coding-agent";
import { buildNvidiaProviderConfig, createNvidiaStreamSimple } from "./core.js";

export default function nvidiaCustomExtension(pi: ExtensionAPI): void {
  pi.registerProvider(
    "nvidia-custom",
    buildNvidiaProviderConfig(
      createNvidiaStreamSimple((model, context, options) =>
        streamSimpleOpenAICompletions(
          model as Model<"openai-completions">,
          context,
          options,
        ),
      ),
    ),
  );
}
