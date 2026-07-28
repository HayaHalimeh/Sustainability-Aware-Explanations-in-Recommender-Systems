FROM python:3.11-slim

WORKDIR /app

# System deps (optional but common)
RUN apt-get update && apt-get install -y --no-install-recommends \
    build-essential \
    && rm -rf /var/lib/apt/lists/*

# Install Python deps first (better caching)
# If you have requirements.txt at project root, adjust path accordingly.
COPY requirements.txt /app/requirements.txt
RUN pip install --no-cache-dir -r /app/requirements.txt

# Copy the entire repo so root modules (kb_recommender.py etc.) are importable
COPY . /app

# Expose backend port
EXPOSE 8000

# Run uvicorn (no --reload in containers unless you explicitly want dev mode)
CMD ["uvicorn", "backend.accommodation_app:app", "--host", "0.0.0.0", "--port", "8000"]
