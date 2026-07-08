# Web App

Next.js website for SRT to Burmese subtitle translation.

## Run

```bash
npm install
cp .env.example .env.local
npm run dev
```

Open `http://localhost:3000`.

## Mock mode

```env
TRANSLATION_PROVIDER=mock
```

## Local mode

Start `local-api` first, then set:

```env
TRANSLATION_PROVIDER=local
LOCAL_TRANSLATION_API_URL=http://localhost:8000/translate
```

## Claude mode

```env
TRANSLATION_PROVIDER=claude
ANTHROPIC_API_KEY=your_key_here
```
