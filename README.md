![pi-custom-provider-nvidia banner](images/banner.png)

Curated Pi custom provider for NVIDIA NIM at `https://integrate.api.nvidia.com/v1`.

## Install

```bash
# Install globally
pi install git:github.com/vedang/pi-custom-provider-nvidia

# Or install for just the current project
pi install -l git:github.com/vedang/pi-custom-provider-nvidia
```

## Status

This repo now ships a **static, validated catalog** of coding-safe text models instead of an empty scaffold.

The provider uses:
- base URL: `https://integrate.api.nvidia.com/v1`
- API key env var: `NVIDIA_API_KEY`
- Pi API mode: `openai-completions`

## Chosen model catalog

These are the models I think the provider should expose. They are already wired into the provider as the current proposed default catalog.

| Provider | Model ID | Display name | Why keep it |
|---|---|---|---|
| OpenAI | `openai/gpt-oss-120b` | `GPT-OSS 120B` | Passed basic chat, tool call, and tool-result roundtrip. Strong open coding/reasoning option. |
| Z.AI | `z-ai/glm-5.1` | `GLM 5.1` | Passed live validation cleanly. Good high-capability general model. |
| DeepSeek | `deepseek-ai/deepseek-v3.2` | `DeepSeek V3.2` | Passed provider-stream basic chat and tool-result validation. |
| MiniMax | `minimaxai/minimax-m2.7` | `MiniMax M2.7` | Included per your request; provider-stream validation passed when using `system` instead of `developer`. |
| Qwen | `qwen/qwen3-next-80b-a3b-instruct` | `Qwen3 Next 80B` | Passed chat + tool roundtrip and behaved cleanly. |
| Meta | `meta/llama-3.3-70b-instruct` | `Llama 3.3 70B` | Clean baseline model with stable tool use in provider-stream testing. |

### Why these six

They were selected because they passed the behaviors Pi cares about most:
1. basic text generation
2. forced tool call emission
3. valid follow-up text after a tool result
4. acceptable behavior through Pi's actual provider-stream path

`minimax-m2.7` stays in because you explicitly asked for it and it passes protocol checks, but it is more format-noisy than the others.

## Why catalog is static instead of dynamic

NVIDIA's live `/v1/models` endpoint is useful for discovery, but not sufficient for safe Pi registration.

`/v1/models` gives model IDs, but **does not give enough Pi-critical metadata** such as:
- reliable context window
- reliable max output tokens
- image/tool compatibility
- `developer` vs `system` role compatibility
- whether tool calling works only for the first turn or also after tool results
- whether reasoning fields behave in a Pi-compatible way

Live validation showed that model behavior varies substantially even on same endpoint:
- some models reject tool use entirely
- some emit tool calls but fail after tool results
- some consume output budget on reasoning and return empty final content
- some return odd tool-result formatting even when request succeeds
- some look fine over raw HTTP but still misbehave through Pi's actual stream path

Because of that, dynamic registration would expose many models that are technically listed but **not safe defaults for Pi agent work**.

## Conservative metadata choices

Because NVIDIA does not expose full per-model metadata in `/v1/models`, this provider uses conservative shared defaults for the validated catalog:
- `contextWindow = 131072`
- `maxTokens = 8192`
- `input = ["text"]`
- `reasoning = false`

### Why `reasoning = false`

Some validated models return reasoning-like fields, but reasoning control is not yet uniformly validated across providers on NVIDIA NIM. For now the provider keeps Pi reasoning mode disabled and favors stable text/tool behavior.

## Model-specific compat

All exposed models set:
- `compat.maxTokensField = "max_tokens"`

Additional override:
- `minimaxai/minimax-m2.7` sets `compat.supportsDeveloperRole = false`

## Why I am **not** including some of your requested models

| Model ID | Why I am leaving it out |
|---|---|
| `google/gemma-4-31b-it` | Provider-stream basic generation timed out before we could even reach tool validation. Too unreliable right now. |
| `moonshotai/kimi-k2-thinking` | Basic generation timed out in provider-stream validation. Too slow / unstable for default exposure. |
| `z-ai/glm4.7` | Emitted tool call, but final post-tool assistant text came back empty. Same failure mode that disqualified other models. |

## Other intentionally excluded models

| Model ID | Why excluded |
|---|---|
| `z-ai/glm5` | Removed per your request; deprecated in favor of `glm-5.1`. |
| `openai/gpt-oss-20b` | Tool call worked, but tool-result follow-up returned empty final content during validation. |
| `deepseek-ai/deepseek-v3.1-terminus` | Tool call worked, but tool-result follow-up returned empty final content. |
| `meta/llama-3.1-70b-instruct` | Looked good at raw-HTTP level, but provider-stream testing still produced empty final tool-result output. |
| `qwen/qwen2.5-coder-32b-instruct` | Tool use unsupported. |
| `qwen/qwen3.5-122b-a10b` | Returned `toolUse` again instead of a clean final answer after tool result. |
| `qwen/qwen3.5-397b-a17b` | Passed one probe, but timed out in repeated provider-stream tool-roundtrip testing. Not stable enough for default exposure yet. |
| `mistralai/devstral-2-123b-instruct-2512` | Tool-result continuation hit parse errors. |
| `mistralai/mistral-medium-3-instruct` | Raw HTTP looked promising, but Pi-provider live tests timed out / errored. |
| `moonshotai/kimi-k2.5` | Produced reasoning-heavy / empty-final behavior on terse prompts. |
| `meta/llama-4-maverick-17b-128e-instruct` | Did not emit a normal tool call through the Pi stream path. |
| `meta/llama-3.2-11b-vision-instruct` | Vision model; this provider currently stays text-only. |

## Live validation summary

Validation artifacts are stored under:
- `.agents/plans/20260423T155612--validate-nvidia-models-and-docs__inprogress/`

Key live checks performed with `NVIDIA_API_KEY`:
- `/v1/models` discovery
- per-model forced tool-call test
- per-model tool-result roundtrip test
- basic text generation test
- provider-stream validation for shortlisted models
- wrapper-level `temperature: 0` clamping validation

## Live tests

Live tests are gated by `NVIDIA_API_KEY` and live in:
- `__tests__/llm/live.test.ts`

Default live runs are a **smoke subset** for stable, repeatable coverage:
- `openai/gpt-oss-120b`
- `qwen/qwen3-next-80b-a3b-instruct`
- `meta/llama-3.3-70b-instruct`

Run them with:

```bash
make test-llm
# or
bun run test:llm
```

To run the slower full exposed catalog sweep instead:

```bash
NVIDIA_LIVE_FULL=1 make test-llm
```

## Development

```bash
make init
make test
make check
make format
```

## Review note

Current proposed exposed catalog for your review:
- `openai/gpt-oss-120b`
- `z-ai/glm-5.1`
- `deepseek-ai/deepseek-v3.2`
- `minimaxai/minimax-m2.7`
- `qwen/qwen3-next-80b-a3b-instruct`
- `meta/llama-3.3-70b-instruct`

If you want changes after review, easiest edits are:
- swap one validated model for another candidate
- tighten or expand the catalog size
- enable reasoning later on a per-model basis after extra validation
