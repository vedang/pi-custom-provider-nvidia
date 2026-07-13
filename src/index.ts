import { streamSimple } from "@earendil-works/pi-ai/api/openai-completions";
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";
import { buildNvidiaProviderConfig, createNvidiaStreamSimple } from "./core.js";

export default function nvidiaCustomExtension(pi: ExtensionAPI): void {
  pi.registerProvider(
    "nvidia-custom",
    buildNvidiaProviderConfig(createNvidiaStreamSimple(streamSimple)),
  );
}
