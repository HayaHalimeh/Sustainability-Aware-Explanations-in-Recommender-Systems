# Running the study's explanation prompts with any LLM

A slim, **model-agnostic** harness that sends the paper's explanation prompts to
several LLM providers and shows the generated explanations for one item.

## Contents

```
explanations_generator.py   provider-routing generator (OpenAI / Anthropic / Gemini / local)
prompts.py                  the study's explanation prompts (identical to the deployed apps)
kb_recommender.py           preference-based recommender (used to pick a matched item)
demo_coffee.ipynb     demo: explanations for one instant-coffee item
demo_hotels.ipynb     demo: explanations for one hotel
requirements.txt
```

Item pools are **read from the deployed study folders**
(`../Coffee/preference_only/data/`, `../Hotels/preference_only/data/`).

## Providers

Provider is inferred from the model name (or pass `provider=` explicitly):

| Model name (examples)                | Provider  | Env var(s)                                |
| ------------------------------------ | --------- | ----------------------------------------- |
| `gpt-5.2`, `o3`, `gpt-4o`            | OpenAI    | `OPENAI_API_KEY`                          |
| `claude-sonnet-4-6`                  | Anthropic | `ANTHROPIC_API_KEY`                       |
| `gemini-2.5-flash`, `gemini-1.5-pro` | Gemini    | `GOOGLE_API_KEY`                          |
| `qwen2.5`, `llama3.1`, `ollama/…`    | local     | `LOCAL_LLM_BASE_URL`, `LOCAL_LLM_API_KEY` |

The prompt text is identical across providers; only the API call differs.

## Setup

```bash
pip install -r requirements.txt
```

Create a `.env` in this folder with whatever keys you have (unused providers are
never instantiated, so a subset is fine):

```
OPENAI_API_KEY=...
ANTHROPIC_API_KEY=...
GOOGLE_API_KEY=...
LOCAL_LLM_BASE_URL=http://localhost:11434/v1
LOCAL_LLM_API_KEY=ollama
```

### Local model (Llama / Qwen) via Ollama

```bash
ollama pull qwen2.5      # or: ollama pull llama3.1
ollama serve             # OpenAI-compatible API on :11434
```

Use a model name like `ollama/qwen2.5`. Any OpenAI-compatible server (vLLM, LM
Studio, …) works — point `LOCAL_LLM_BASE_URL` at it.

## Run

Open `demo_coffee.ipynb` or `demo_hotels.ipynb` and _Run All_. Each
notebook picks one preference-matched item and prints a table of
explanation style (preference_only / mechanism-free / framing / social descriptive norm) × model.
