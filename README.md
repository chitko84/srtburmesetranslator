# SRTBurma - Local English to Burmese SRT Subtitle Translator

SRTBurma is a local-first subtitle translation tool for converting English `.srt` subtitle files into Burmese while preserving the full subtitle structure. It is built for creators, editors, students, and localization workflows that need a clean Burmese `.srt` file without relying on paid cloud translation APIs.

The project includes a polished Next.js web interface and a local Python FastAPI translation server powered by an open-source NLLB model.

![SRTBurma](web/public/branding/srtburma-logo.png)

## Highlights

- Translate English SRT dialogue into Burmese.
- Preserve subtitle indexes exactly.
- Preserve timestamps exactly.
- Preserve blank-line SRT block separation.
- Preserve original subtitle order.
- Translate only subtitle dialogue text.
- Upload `.srt` files or paste subtitle text directly.
- Handle full movie subtitle files with safe chunking.
- Show real streaming progress with a numeric percentage.
- Show real elapsed translation time while processing.
- Copy translated output instantly.
- Download the final Burmese `.srt` file.
- Run locally with a free FastAPI translation server.
- No paid OpenAI, Claude, or other paid API is required for local mode.

## Project Structure

```text
free-srt-burmese-translator/
  web/                  Next.js website and API routes
  local-api/            Python FastAPI local translation server
  sample-test.srt       Small sample subtitle file
  srtburmalogo.png      Source logo asset
  README.md             Project documentation
```

## Tech Stack

### Website

- Next.js 14 App Router
- React 18
- TypeScript
- Tailwind CSS
- Lucide React icons
- Streaming NDJSON translation progress

### Local Translation API

- Python
- FastAPI
- PyTorch
- Hugging Face Transformers
- `facebook/nllb-200-distilled-600M`

## Local URLs

After both servers are running:

```text
Website:       http://localhost:3000
API health:    http://localhost:8000/health
API docs:      http://localhost:8000/docs
Translate API: http://localhost:8000/translate
```

## Requirements

Install these before running the project:

- Node.js 18 or newer
- npm
- Python 3.10 or newer recommended
- Windows PowerShell
- Enough disk space for the local translation model

CPU translation works, but full movie SRT files can take a long time. A CUDA-capable GPU may improve performance if PyTorch is installed with GPU support.

## Setup

Clone the repository:

```powershell
git clone https://github.com/chitko84/srtburmesetranslator.git
cd srtburmesetranslator
```

Install website dependencies:

```powershell
cd web
npm install
```

Create or confirm `web\.env.local`:

```env
TRANSLATION_PROVIDER=local
LOCAL_TRANSLATION_API_URL=http://localhost:8000/translate
ANTHROPIC_API_KEY=
CLAUDE_MODEL=claude-sonnet-4-5
MAX_SRT_CHARACTERS=1000000
MAX_BLOCKS_PER_CHUNK=10
MAX_CHARS_PER_CHUNK=1500
```

Set up the local Python API:

```powershell
cd ..\local-api
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
```

## Running the App

Use two terminals.

### Terminal 1 - Local FastAPI Translation Server

```powershell
cd "C:\Users\chitk\Downloads\free-srt-burmese-translator\free-srt-burmese-translator\local-api"
.\.venv\Scripts\Activate.ps1
uvicorn main:app --port 8000
```

Important: for real full movie translation testing, run without `--reload`. Reloading forces the model to restart and can make the API temporarily unavailable.

Check API health:

```powershell
curl.exe "http://localhost:8000/health"
```

Expected shape:

```json
{
  "status": "ok",
  "model_loaded": true,
  "device": "cpu",
  "model": "facebook/nllb-200-distilled-600M"
}
```

### Terminal 2 - Next.js Website

```powershell
cd "C:\Users\chitk\Downloads\free-srt-burmese-translator\free-srt-burmese-translator\web"
npm run dev
```

Open:

```text
http://localhost:3000
```

## How It Works

1. Paste SRT text or upload an `.srt` file.
2. The website validates the SRT structure.
3. Subtitle blocks are parsed into indexes, timestamps, and dialogue text.
4. Dialogue text is split into safe chunks.
5. The Next.js streaming endpoint translates chunks through the local FastAPI server.
6. Progress events stream back to the browser as NDJSON.
7. The UI updates the progress percentage and elapsed timer.
8. The final Burmese dialogue is mapped back to the original subtitle blocks.
9. A valid Burmese `.srt` file is rebuilt with original indexes and timestamps preserved.

## Streaming Progress

The frontend uses:

```text
POST /api/translate/stream
```

The route streams newline-delimited JSON events such as:

```json
{"type":"start","percent":0,"message":"Reading subtitle blocks..."}
{"type":"progress","percent":1,"message":"Parsed 1721 subtitle blocks."}
{"type":"progress","percent":42,"message":"Translating chunk 38 of 87..."}
{"type":"progress","percent":96,"message":"Building Burmese SRT..."}
{"type":"complete","percent":100,"message":"Translation complete","translatedSrt":"..."}
```

The percentage is based on real translation progress events. It is not based on elapsed time.

## Elapsed Translation Timer

The progress panel includes a real elapsed timer. It:

- Starts when translation begins.
- Uses the actual start timestamp.
- Updates once per second while translating.
- Stops on success or failure.
- Keeps the final duration visible.
- Resets for a new translation or when Clear is clicked.

Example labels:

```text
Elapsed time: 5 secs
Elapsed time: 1 min 5 secs
Completed in: 7 mins 14 secs
Elapsed time before failure: 2 mins 8 secs
```

## Chunking And File Limits

Default website limits:

```env
MAX_SRT_CHARACTERS=1000000
MAX_BLOCKS_PER_CHUNK=10
MAX_CHARS_PER_CHUNK=1500
```

These defaults are chosen for stability with local CPU translation. Larger chunks may be faster but can make local translation slower to respond or less stable on modest machines.

## Local API Limits

The FastAPI server protects itself with request limits:

- Maximum texts per request: `100`
- Maximum characters per text item: `5000`

The website sends small chunks so normal full movie subtitle files stay within these limits.

## Sample SRT

```srt
1
00:00:01,000 --> 00:00:03,000
Hello everyone, welcome back.

2
00:00:04,000 --> 00:00:06,000
Today we are talking about old games.

3
00:00:07,000 --> 00:00:09,000
Okay, let's start.

4
00:00:10,000 --> 00:00:12,000
[Music]
```

## Expected Output Rules

The translated output must preserve:

- Subtitle numbers
- Timestamp lines
- Blank line block separation
- Original block order
- Valid `.srt` structure

Only subtitle dialogue text should change.

## Useful Commands

Run lint:

```powershell
cd web
npm run lint
```

Run production build:

```powershell
cd web
npm run build
```

Compile-check the Python API:

```powershell
cd local-api
.\.venv\Scripts\python.exe -m py_compile main.py
```

## Troubleshooting

### Next.js Cannot Find `./948.js`, `./276.js`, Or Another Chunk

This is a stale `.next` development cache issue.

Stop the web server, then run:

```powershell
cd "C:\Users\chitk\Downloads\free-srt-burmese-translator\free-srt-burmese-translator\web"
Remove-Item -Recurse -Force .next
npm run dev
```

Then refresh the browser with `Ctrl + F5`.

### Local Translation API Is Not Running

Start the API:

```powershell
cd local-api
.\.venv\Scripts\Activate.ps1
uvicorn main:app --port 8000
```

Check:

```powershell
curl.exe "http://localhost:8000/health"
```

### Model Takes A Long Time To Start

The first run may download and load the model. Wait until `/health` reports:

```json
"model_loaded": true
```

### Full Movie Translation Is Slow

This is expected on CPU. The UI should remain responsive and show real chunk progress and elapsed time.

## Branding Assets

The app uses:

```text
web/public/branding/srtburma-logo.png
web/public/images/subtitle-workspace.jpg
web/app/icon.png
web/public/favicon.png
```

The root source logo is kept as:

```text
srtburmalogo.png
```

## Notes

- This project is designed for local translation mode.
- Translation quality depends on the local open-source model.
- The project avoids paid API requirements for normal local use.
- Full movie translations can take significant time on CPU.

## License

Add a license file before publishing this project for wider public reuse.
