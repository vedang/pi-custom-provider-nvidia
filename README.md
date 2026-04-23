# pi-custom-provider-nvidia

Scaffold for a Pi custom provider backed by NVIDIA NIM at `https://integrate.api.nvidia.com/v1`.

## Status

This repo now contains copied TypeScript/build/test scaffold from `pi-custom-provider-zai`, but NVIDIA-specific source was rewritten as a clean starter instead of carrying over ZAI provider logic.

Current scaffold intentionally **does not register a final model catalog yet**. Research showed that NVIDIA's live `/v1/models` endpoint exposes model IDs, but not enough metadata to safely hard-code `contextWindow`, `maxTokens`, reasoning support, image support, and Pi-specific compat flags without validation.

## What research already confirmed

- NVIDIA endpoint is OpenAI-compatible.
- Base URL for Pi provider should be `https://integrate.api.nvidia.com/v1`.
- Provider should use `NVIDIA_API_KEY`.
- Live endpoint returns `133` models from `/v1/models`.
- Live `POST /v1/chat/completions` works with standard OpenAI-style payloads.
- Live endpoint rejects `temperature: 0`; this scaffold clamps non-positive temperatures to `0.01` before request payload dispatch.
- Live tool-calling works for at least `openai/gpt-oss-20b` using OpenAI-style `tools` and `tool_calls`.

## Candidate model set to validate next

See `src/core.ts` → `NVIDIA_CANDIDATE_MODELS`.

Seed list includes tweet-mentioned models and one verified tool-capable model:

- `minimaxai/minimax-m2.7`
- `z-ai/glm-5.1`
- `moonshotai/kimi-k2.5`
- `deepseek-ai/deepseek-v3.2`
- `openai/gpt-oss-120b`
- `openai/gpt-oss-20b`
- `sarvamai/sarvam-m`
- `meta/llama-3.2-11b-vision-instruct`

## Next implementation steps

1. Validate per-model metadata: context window, max output, reasoning support, image support.
2. Curate coding-agent-safe default catalog instead of exposing all 133 models.
3. Add Pi compat flags per family, especially `maxTokensField: "max_tokens"` and any reasoning quirks.
4. Add live LLM tests against selected models with `NVIDIA_API_KEY`.
5. Confirm tool use on final default models, not only `openai/gpt-oss-20b`.
6. Decide whether to expose one provider (`nvidia-custom`) or separate curated sub-families.

## Development

```bash
make init
make test
make check
make format
```
