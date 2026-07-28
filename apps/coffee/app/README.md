# Coffee study app (all four conditions)

Single application for the instant-coffee study. The between-subjects condition
is a **build-time switch**: the backend, recommender (`kb_recommender.py`),
prompts (`prompts.py`), generator (`explanations_generator.py`), and item data
are identical across conditions — only `frontend/src/studyConfig.js`, selected
via `REACT_APP_CONDITION`, changes.

Conditions: `preference_only` | `mechanism_free` | `framing` | `descriptive_norm`
(defaults to `preference_only`).

## Run one condition (Docker)
```bash
CONDITION=framing docker compose up --build
# frontend -> http://localhost:3000   backend -> http://localhost:8000
```
`CONDITION` sets both the frontend build (`REACT_APP_CONDITION`) and the backend
env; each condition logs to its own `backend/<condition>_runs.sqlite`.

## Run without Docker (dev)
```bash
pip install -r requirements.txt
uvicorn backend.coffee_app:app --reload --port 8000        # backend
cd frontend && REACT_APP_CONDITION=framing npm start        # frontend
```
