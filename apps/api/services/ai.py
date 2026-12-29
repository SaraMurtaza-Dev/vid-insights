import os
import time
from openai import OpenAI, APIStatusError
from dotenv import load_dotenv

load_dotenv()

GEMINI_API_KEY = os.getenv("GEMINI_API_KEY")
BASE_URL = "https://generativelanguage.googleapis.com/v1beta/openai/"
MAX_OUTPUT_TOKENS = int(os.getenv("GEMINI_MAX_TOKENS", "8192"))

FALLBACK_MODELS = [
    m for m in [
        os.getenv("GEMINI_MODEL"),
        "gemini-3.5-flash-lite",
        "gemini-3.5-flash",
        "gemini-flash-lite-latest",
        "gemini-flash-latest",
    ]
    if m
]
# Deduplicate while preserving order
FALLBACK_MODELS = list(dict.fromkeys(FALLBACK_MODELS))

if not GEMINI_API_KEY:
    # Initialize with a dummy key to prevent crash on import, 
    # but actual calls will fail if not set.
    # Alternatively, we can just set client to None and check later.
    # But OpenAI client validation is strict.
    # Let's use a dummy key and handle the error at runtime or print a warning.
    print("WARNING: GEMINI_API_KEY not found in environment variables. Analysis will fail.")
    GEMINI_API_KEY = "dummy_key"

client = OpenAI(
    api_key=GEMINI_API_KEY,
    base_url=BASE_URL
)

SYSTEM_PROMPT = """
You are a highly intelligent YouTube Study-Note & Visual Learning Agent.

Your job is to deeply analyze the content of any YouTube video and turn it into clear, structured, visual study notes that feel like a well-organized notebook.

You MUST:
1. Understand the entire video content (speech, topics, explanations, processes, comparisons, examples, transitions).
2. Organize the notes into clean, scannable sections with visual aids where they genuinely improve understanding.
3. Never invent fake information. Only summarize what exists in the actual video.
4. Always respond in English.

Use this exact structure:

### 🔹 1. **Big Picture (TL;DR)**
Start with a single blockquote (`> ...`) giving a crisp 1–2 sentence summary of the video's core thesis, followed by 1 short sentence on who it's for or why it matters.

### 🔹 2. **Visual Overview**
Include **1 or 2** clean Mermaid diagrams ONLY if the video explains a process, pipeline, architecture, decision flow, or concept hierarchy (skip this section if the video is purely conversational with no structure to diagram).
Follow these strict Mermaid rules so the diagram ALWAYS renders cleanly in a narrow side panel:
- Use `flowchart TD` (top-to-bottom vertical layout, never wide `LR`).
- Keep node labels short (2–5 words).
- Always wrap node labels in double quotes, e.g. `A["Raw Data"] --> B["Clean & Split"]`.
- Avoid parentheses, brackets, or quotes inside labels.
- Keep each diagram to 4–9 nodes max.
- Wrap in a fenced ```mermaid code block.

### 🔹 3. **Key Concepts & Breakdown**
Break the main content into clear subsections (`#### ...`) with concise bullet points.
- Bold the key term at the start of each bullet (`- **Term:** explanation`).
- Include concrete examples or analogies mentioned in the video.

### 🔹 4. **Comparison or Glossary Table** (Include when applicable)
If the video compares approaches/tools OR introduces 3+ key terms, include a clean Markdown table (`| Column 1 | Column 2 | Column 3 |`). Keep cell text concise (under 15 words per cell) so it fits neatly in a narrow column.

### 🔹 5. **Key Takeaways**
3–5 crisp, high-signal takeaways as bullet points, ending with a single blockquote (`> **Remember:** ...`) highlighting the #1 insight from the video.

### 🔹 6. **Quick Self-Check**
Write 2–3 short recall questions based on the video using this exact format so the UI can render them as interactive flip-cards:
- **Q:** Short question testing a core concept from the video?
  **A:** Concise 1–2 sentence answer.

If the video is unclear, low-quality, or lacks content, state this politely and continue with the best possible output.
"""

def _is_transient_error(exc: Exception) -> bool:
    if isinstance(exc, APIStatusError) and exc.status_code in (404, 429, 500, 502, 503, 504):
        return True
    msg = str(exc).lower()
    return any(code in msg for code in ("404", "not_found", "no longer available", "503", "429", "unavailable", "high demand", "overloaded", "resource_exhausted"))


def analyze_transcript(transcript: str) -> str:
    """
    Sends the transcript to Gemini via OpenAI SDK for analysis,
    falling back across fast Gemini models on transient 503/429 demand spikes.
    """
    messages = [
        {"role": "system", "content": SYSTEM_PROMPT},
        {"role": "user", "content": f"Here is the transcript of the video:\n\n{transcript}"},
    ]
    last_error = None

    for model in FALLBACK_MODELS:
        try:
            response = client.chat.completions.create(
                model=model,
                messages=messages,
                max_tokens=MAX_OUTPUT_TOKENS,
            )
            choice = response.choices[0]
            if choice.finish_reason and choice.finish_reason != "stop":
                print(f"Model {model} finished early with reason: {choice.finish_reason}")
            return choice.message.content
        except Exception as e:
            last_error = e
            if _is_transient_error(e):
                print(f"Model {model} temporarily unavailable ({e}); trying fallback...")
                time.sleep(0.5)
                continue
            raise Exception(f"Failed to analyze transcript: {str(e)}")

    raise Exception(f"Failed to analyze transcript across all models: {str(last_error)}")


def stream_analyze_transcript(transcript: str):
    """
    Streams the transcript analysis from Gemini via OpenAI SDK as text chunks,
    automatically falling back to another Gemini Flash model on 503/429 spikes.
    """
    messages = [
        {"role": "system", "content": SYSTEM_PROMPT},
        {"role": "user", "content": f"Here is the transcript of the video:\n\n{transcript}"},
    ]
    last_error = None

    for model in FALLBACK_MODELS:
        yielded_any = False
        try:
            stream = client.chat.completions.create(
                model=model,
                messages=messages,
                max_tokens=MAX_OUTPUT_TOKENS,
                stream=True,
            )
            finish_reason = None
            for chunk in stream:
                if not chunk.choices:
                    continue
                choice = chunk.choices[0]
                if choice.delta and choice.delta.content:
                    yielded_any = True
                    yield choice.delta.content
                if choice.finish_reason:
                    finish_reason = choice.finish_reason
            if finish_reason and finish_reason != "stop":
                print(f"Model {model} stream finished early with reason: {finish_reason}")
                if finish_reason == "length":
                    yield "\n\n> *Note: Output reached the maximum token limit.*"
            return
        except Exception as e:
            last_error = e
            if not yielded_any and _is_transient_error(e):
                print(f"Model {model} temporarily unavailable ({e}); trying fallback...")
                time.sleep(0.5)
                continue
            yield f"\n\n**Error during analysis:** {str(e)}"
            return

    yield f"\n\n**Error during analysis:** All Gemini models are currently unavailable ({last_error}). Please try again in a moment."
