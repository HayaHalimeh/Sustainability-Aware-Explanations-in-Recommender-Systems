#!/usr/bin/env bash
# ---------------------------------------------------------------------------
# Prepare the repository tree for a fresh public GitHub repo.
# Run ONCE from the repository root:   bash cleanup_for_release.sh
#
# Removes build artifacts, caches, embedded git repos, and large derived
# files. Does NOT touch datasets, code, or notebooks. .env files are left in
# place (they hold your API keys) but are already gitignored; delete them
# yourself if you want them gone.
# ---------------------------------------------------------------------------
set -u
cd "$(dirname "$0")"
echo "Cleaning repository at: $(pwd)"
read -r -p "Proceed? [y/N] " ok; [ "$ok" = "y" ] || { echo "aborted"; exit 1; }

echo "0a/7 Removing redundant per-condition app copies (consolidated into"
echo "     Coffee/app and Hotels/app; condition is now a build-time switch)..."
rm -rf Coffee/mechanism_free Coffee/framing Coffee/descriptive_norm 2>/dev/null
rm -rf Hotels/mechanism_free Hotels/framing Hotels/descriptive_norm 2>/dev/null

echo "0b/7 Removing the old perception web-app subfolders (superseded by the slim"
echo "     perception/ notebooks + shared scripts)..."
rm -rf perception/perception_coffee perception/perception_hotels 2>/dev/null

echo "1/7  Removing embedded .git directories (nested repos)..."
#     mindepth 2 protects a git repo you may init at the root.
find . -mindepth 2 -type d -name ".git" -exec rm -rf {} + 2>/dev/null

echo "2/6  Removing node_modules..."
find . -type d -name "node_modules" -exec rm -rf {} + 2>/dev/null

echo "3/6  Removing frontend build output..."
find . -type d -path "*/frontend/build" -exec rm -rf {} + 2>/dev/null

echo "4/6  Removing Python / Jupyter caches..."
find . -type d -name "__pycache__"        -exec rm -rf {} + 2>/dev/null
find . -type d -name ".ipynb_checkpoints" -exec rm -rf {} + 2>/dev/null
find . -name "*.pyc" -delete 2>/dev/null

echo "5/6  Removing large derived artifacts + runtime DBs + OS cruft..."
find . -name "kb_results.csv" -delete 2>/dev/null
find . -name "kb_cache.pkl"   -delete 2>/dev/null
find . -name "*.sqlite"       -delete 2>/dev/null
find . -name ".DS_Store"      -delete 2>/dev/null

echo "6/6  Done."
echo
echo "Left in place on purpose: .env files (your API keys) - gitignored, not committed."
echo "Datasets, code, and notebooks are untouched."
echo
echo "Next:"
echo "  git init"
echo "  git add -A"
echo "  git status        # confirm no .env / node_modules / *.sqlite are staged"
echo "  git commit -m 'Initial public release'"
