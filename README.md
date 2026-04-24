![pi-custom-provider-nvidia banner](images/banner.png)

Curated Pi custom provider for NVIDIA NIM at `https://integrate.api.nvidia.com/v1`.

The provider uses:
- Base URL: `https://integrate.api.nvidia.com/v1`
- API key env var: `NVIDIA_API_KEY`
- Pi API mode: `openai-completions`

## Install

```bash
# Install globally
pi install git:github.com/vedang/pi-custom-provider-nvidia

# Or install for just the current project
pi install -l git:github.com/vedang/pi-custom-provider-nvidia
```

## Model Catalog

Each model in the catalog has been validated against Pi's agent workflows: basic text generation, tool-call emission, and tool-result roundtrip behavior through Pi's provider-stream path.

| Provider | Model ID                           | Display Name   | Notes                                                                                                                  |
|----------|------------------------------------|----------------|------------------------------------------------------------------------------------------------------------------------|
| OpenAI   | `openai/gpt-oss-120b`              | GPT-OSS 120B   | Strong open coding and reasoning option. Passed all validation checks.                                                 |
| Z.AI     | `z-ai/glm-5.1`                     | GLM 5.1        | High-capability general model. Clean validation pass.                                                                  |
| DeepSeek | `deepseek-ai/deepseek-v3.2`        | DeepSeek V3.2  | Passed basic chat and tool-result validation.                                                                          |
| MiniMax  | `minimaxai/minimax-m2.7`           | MiniMax M2.7   | Validation passed when using `system` role instead of `developer`. More format-noisy than other models in the catalog. |
| Qwen     | `qwen/qwen3-next-80b-a3b-instruct` | Qwen3 Next 80B | Passed chat and tool roundtrip cleanly.                                                                                |
| Meta     | `meta/llama-3.3-70b-instruct`      | Llama 3.3 70B  | Stable baseline model with reliable tool use.                                                                          |

## Why a Static Catalog

NVIDIA's `/v1/models` endpoint returns model IDs but does not expose Pi-critical metadata such as context window, max output tokens, tool compatibility, role support (`developer` vs `system`), or reasoning-field behavior. Model behavior on the same endpoint varies substantially:

- Some models reject tool use entirely.
- Some emit tool calls but fail on follow-up tool-result turns.
- Some consume output budget on reasoning chunks and return empty final content.
- Some pass raw HTTP checks but misbehave through Pi's provider-stream path.

Dynamic registration would surface models that are technically listed but unsafe for Pi agent work. A static, validated catalog avoids those pitfalls.

## Metadata Defaults

Since NVIDIA does not expose per-model metadata through `/v1/models`, the provider applies conservative shared defaults:

- `contextWindow = 131072`
- `maxTokens = 8192`
- `input = ["text"]`
- `reasoning = false`

Reasoning is kept off because reasoning control has not been uniformly validated across providers on NVIDIA NIM. The provider prioritizes stable text and tool behavior.

## Model-Specific Overrides

| Model                    | Override                               |
|--------------------------|----------------------------------------|
| All exposed models       | `compat.maxTokensField = "max_tokens"` |
| `minimaxai/minimax-m2.7` | `compat.supportsDeveloperRole = false` |

## Excluded Models

The following models were evaluated but excluded from the default catalog due to validation failures.

### Failed Basic Generation or Tool Use

| Model ID                                  | Failure Mode                                                               |
|-------------------------------------------|----------------------------------------------------------------------------|
| `google/gemma-4-31b-it`                   | Provider-stream basic generation timed out before tool validation.         |
| `moonshotai/kimi-k2-thinking`             | Basic generation timed out in provider-stream validation.                  |
| `moonshotai/kimi-k2.5`                    | Produced reasoning-heavy output with empty final content on terse prompts. |
| `qwen/qwen2.5-coder-32b-instruct`         | Tool use unsupported.                                                      |
| `meta/llama-4-maverick-17b-128e-instruct` | Did not emit a normal tool call through the Pi stream path.                |
| `meta/llama-3.2-11b-vision-instruct`      | Vision model; this provider is text-only.                                  |
| `mistralai/mistral-medium-3-instruct`     | Provider-stream live tests timed out.                                      |
| `mistralai/devstral-2-123b-instruct-2512` | Tool-result continuation hit parse errors.                                 |

### Failed Tool-Result Roundtrip

| Model ID                             | Failure Mode                                                                 |
|--------------------------------------|------------------------------------------------------------------------------|
| `z-ai/glm4.7`                        | Emitted tool call but returned empty final assistant text after tool result. |
| `openai/gpt-oss-20b`                 | Tool call succeeded; tool-result follow-up returned empty final content.     |
| `deepseek-ai/deepseek-v3.1-terminus` | Tool call succeeded; tool-result follow-up returned empty final content.     |
| `meta/llama-3.1-70b-instruct`        | Provider-stream testing returned empty final tool-result output.             |
| `qwen/qwen3.5-122b-a10b`             | Returned a second `toolUse` instead of a final answer after tool result.     |
| `qwen/qwen3.5-397b-a17b`             | Passed one probe but timed out in repeated tool-roundtrip testing.           |

### Deprecated or Superseded

| Model ID    | Reason                            |
|-------------|-----------------------------------|
| `z-ai/glm5` | Deprecated in favor of `glm-5.1`. |

## Live Tests

Live tests require `NVIDIA_API_KEY` and are defined in `__tests__/llm/live.test.ts`.

Default runs cover a smoke subset:

- `openai/gpt-oss-120b`
- `qwen/qwen3-next-80b-a3b-instruct`
- `meta/llama-3.3-70b-instruct`

```bash
make test-llm
# or
bun run test:llm
```

To run the full catalog sweep:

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
