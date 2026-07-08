# Local Translation API

Free local English-to-Burmese translation API using FastAPI and Hugging Face Transformers.

## Install

```bash
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
```

Windows PowerShell:

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
```

## Run

```bash
uvicorn main:app --reload --port 8000
```

Open:

```text
http://localhost:8000/docs
```

Health:

```text
http://localhost:8000/health
```

The first run downloads the model. CPU translation can be slow.
