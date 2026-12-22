# Model tiers

The workload form labels catalogue choices as **Flagship**, **Mid-tier**, or **Smallest** so users can express a quality/cost preference. Tier labels and task tags are heuristic routing hints, not benchmark results, service-level commitments, or claims of production equivalence. Evaluate replacement models with representative prompts and acceptance criteria before changing traffic.

| Provider | Flagship | Mid-tier | Smallest |
|---|---|---|---|
| OpenAI | GPT-6.3 Astra | GPT-6.2 Sol | GPT-6 Luna |
| Anthropic | Claude Fable 5.2 and Opus 5.5 | Claude Sonnet 5.5 | Claude Haiku 5.5 |
| Google | Gemini 4 Carbon | Gemini 4 Neon | Gemini Helium |
| Mistral | Mistral Large 4 | Mistral 5 Flash | Mistral 5 Nano |
| DeepSeek | DeepSeek V4 Pro | DeepSeek V4.1 Flash (thinking) | DeepSeek V4.1 Flash (non-thinking) |
| Groq-hosted open-weight | GPT-OSS 120B | Qwen 3.8 27B (Preview) | GPT-OSS 20B |

## Important catalogue qualifications

- DeepSeek currently documents two API model IDs: `deepseek-v4-pro` and `deepseek-flash`. The latter supports both thinking and non-thinking modes. The form exposes those two modes as separate choices because they can suit different quality requirements, but they are not distinct models and have the same listed token rates.
- Groq's priced open-weight GPT-OSS production choices are 120B and 20B. Qwen 3.8 27B is listed by Groq as Preview, with a warning not to use Preview models in production; it is included to show a third tier choice and is explicitly marked as Preview in the form.
- Tier labels indicate intended estimate flexibility, not parameter count or a published benchmark ranking. Task tags identify broad candidate applicability and likewise do not guarantee task quality.
- Model IDs, price rates, tier assignments, and provider availability are maintained in [`model-catalog.js`](./model-catalog.js); sources and pricing assumptions are in [`PRICING_SOURCES.md`](./PRICING_SOURCES.md).

Provider model references:

- [OpenAI models and pricing](https://developers.openai.com/api/docs/pricing)
- [Anthropic model pricing](https://platform.claude.com/docs/en/about-claude/pricing)
- [Gemini models](https://aistudio.google.com/docs/models)
- [Mistral models and pricing](https://docs.mistral.ai/inference/pricing/)
- [DeepSeek model IDs and pricing](https://api-docs.deepseek.com/quick_start/pricing)
- [Groq supported models](https://console.groq.com/docs/models)
