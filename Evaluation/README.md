# Evaluation — results and stimulus audit

```
analysis/
  analysis_pipeline.ipynb   behavioural results (RQ1-RQ3), demographics, checks, figures
  figures/                  figures written by the notebook
stimuli/
  stimuli_validation.ipynb  artifact screening, text properties, distinctiveness, judge + human agreement
  llm_as_judge.ipynb        re-runs the GPT-5.2 judge audit (optional, needs an OpenAI key)
```

## Setup (VS Code or Jupyter)

1. Create an environment with Python 3.10+ and install the packages
   ```bash
   pip install -r Evaluation/requirements.txt
   ```
2. Open the repository folder in VS Code, open a notebook, choose the environment as
   kernel (top right), and click *Run All*.

The notebooks locate the repository root themselves (the first folder upwards that
contains `datasets/`), so they run from any working directory. All inputs come from
`datasets/`, and nothing outside the repository is needed.

## Inputs

| File | Content |
|---|---|
| `datasets/user_data.csv` | responses of all 535 participants before the artifact exclusion |
| `datasets/llm_explanations.csv` | the 2,140 explanations shown (4 per participant) |
| `datasets/exclude_participants.json` | the 6 participants whose explanations contained generation artifacts. Written by `stimuli_validation.ipynb` (Step 1) and applied by every notebook, giving the final N = 529 |
| `datasets/stimulus_validation/` | published judge audit (`fidelity_audit_results.json`, `grounding_audit_results.csv`), scoring keys, and the two raters' blind coding sheets |

## Run order

1. `stimuli/stimuli_validation.ipynb`. Step 4 downloads the `all-mpnet-base-v2`
   embedding model from Hugging Face on its first run.
2. `analysis/analysis_pipeline.ipynb`. Figures are written to `analysis/figures/`.
3. Optional: `stimuli/llm_as_judge.ipynb` re-runs the judge audit. Put
   `OPENAI_API_KEY=...` in `Evaluation/stimuli/.env`. Results are written to
   `stimuli/outputs/`, so the published audit in `datasets/stimulus_validation/` is
   never overwritten. To score a fresh run, set `VALID` in the first cell of
   `stimuli_validation.ipynb` to `stimuli/outputs`. Because the judge is an LLM, a
   re-run can differ slightly from the published audit.
