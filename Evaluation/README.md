# Evaluation — includes the results and the stimulus audit

```
anaylsis/               behavioural results (RQ1-RQ3), demographics, checks, figures
stimuli/                stimulus validation: text stats, distinctiveness, LLM-judge + human IRR
```

## Setup

To run code for your experiment, you have to install necessary packages

```bash
pip install -r requirements.txt
```

`stimuli/llm_as_judge.ipynb` needs an OpenAI key (`OPENAI_API_KEY` in `stimuli/.env`).

## Scripts

1. `stimuli/llm_as_judge.ipynb` — GPT-5 audits the explanations.
2. `stimuli/stimuli_validation.ipynb` — text-property, distinctiveness, fidelity and grounding checks.
3. `anaylsis/analysis_pipeline.ipynb` — demographics, randomization + manipulation checks,
   RQ1-RQ3 models, subjective-evaluation models, and the result figures (`anaylsis/figures/`).
