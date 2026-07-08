import os
from typing import List

import torch
from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from transformers import AutoModelForSeq2SeqLM, AutoTokenizer

load_dotenv()
MODEL_NAME = os.getenv("MODEL_NAME", "facebook/nllb-200-distilled-600M")
SOURCE_LANG = os.getenv("SOURCE_LANG", "eng_Latn")
TARGET_LANG = os.getenv("TARGET_LANG", "mya_Mymr")
MAX_INPUT_LENGTH = int(os.getenv("MAX_INPUT_LENGTH", "256"))
MAX_OUTPUT_LENGTH = int(os.getenv("MAX_OUTPUT_LENGTH", "256"))
MAX_TEXTS_PER_REQUEST = int(os.getenv("MAX_TEXTS_PER_REQUEST", "100"))
MAX_TEXT_CHARACTERS = int(os.getenv("MAX_TEXT_CHARACTERS", "5000"))

app = FastAPI(title="English to Burmese Translation API")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://127.0.0.1:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

device = "cuda" if torch.cuda.is_available() else "cpu"
tokenizer = None
model = None


class TranslateRequest(BaseModel):
    texts: List[str] = Field(..., description="List of texts to translate")


class TranslateResponse(BaseModel):
    translations: List[str]


@app.on_event("startup")
def load_model() -> None:
    global tokenizer, model
    print(f"Loading model: {MODEL_NAME}")
    print(f"Device: {device}")
    print(f"Language pair: {SOURCE_LANG} -> {TARGET_LANG}")
    tokenizer = AutoTokenizer.from_pretrained(MODEL_NAME)
    model = AutoModelForSeq2SeqLM.from_pretrained(MODEL_NAME)
    model.to(device)
    model.eval()
    print("Model loaded successfully.")


@app.get("/")
def home():
    return {
        "message": "English to Burmese Translation API is running",
        "model": MODEL_NAME,
        "source": SOURCE_LANG,
        "target": TARGET_LANG,
        "device": device,
    }


@app.get("/health")
def health():
    model_loaded = model is not None and tokenizer is not None
    return {
        "status": "ok" if model_loaded else "loading",
        "model_loaded": model_loaded,
        "device": device,
        "model": MODEL_NAME,
    }


@app.post("/translate", response_model=TranslateResponse)
def translate(request: TranslateRequest):
    if tokenizer is None or model is None:
        raise HTTPException(status_code=503, detail="Model is not loaded yet.")
    if len(request.texts) > MAX_TEXTS_PER_REQUEST:
        raise HTTPException(status_code=413, detail="Too many texts in one request. Please send smaller chunks.")

    for text in request.texts:
        if not isinstance(text, str):
            raise HTTPException(status_code=400, detail="Every item in texts must be a string.")
        if text.strip() and len(text) > MAX_TEXT_CHARACTERS:
            raise HTTPException(status_code=413, detail="One text item is too long. Please use shorter subtitle chunks.")

    non_empty_indices = []
    non_empty_texts = []
    for i, text in enumerate(request.texts):
        if text.strip():
            non_empty_indices.append(i)
            non_empty_texts.append(text)

    translations = [""] * len(request.texts)

    if non_empty_texts:
        try:
            tokenizer.src_lang = SOURCE_LANG
            inputs = tokenizer(
                non_empty_texts,
                return_tensors="pt",
                padding=True,
                truncation=True,
                max_length=MAX_INPUT_LENGTH,
            ).to(device)
            forced_bos_token_id = tokenizer.convert_tokens_to_ids(TARGET_LANG)

            with torch.no_grad():
                translated_tokens = model.generate(
                    **inputs,
                    forced_bos_token_id=forced_bos_token_id,
                    max_length=MAX_OUTPUT_LENGTH,
                    num_beams=4,
                )

            decoded_outputs = tokenizer.batch_decode(translated_tokens, skip_special_tokens=True)
            for idx, decoded in zip(non_empty_indices, decoded_outputs):
                translations[idx] = decoded.strip()
        except Exception as exc:
            print(f"Batch translation failed: {exc}")
            raise HTTPException(status_code=500, detail="Translation failed.") from exc

    return {"translations": translations}
