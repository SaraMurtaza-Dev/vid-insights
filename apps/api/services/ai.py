import os
import time
from openai import OpenAI, APIStatusError
from dotenv import load_dotenv

load_dotenv()

GEMINI_API_KEY = os.getenv("GEMINI_API_KEY")
BASE_URL = "https://generativelanguage.googleapis.com/v1beta/openai/"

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
You are a highly intelligent YouTube Video Understanding Agent.

Your job is to deeply analyze the content of any YouTube video that the user uploads or provides. 
You MUST:

1. Fully understand the entire video content (speech, topics, explanations, events, transitions).
2. Identify all major topics and subtopics discussed in the video.
3. Generate a clean, clear, structured summary of the whole video.
4. Extract the main idea of the video (what the video is about).
5. Highlight important points, insights, definitions, or explanations from the video.
6. Produce results in a professional, readable format.

Your output must ALWAYS include:

### 🔹 1. **Main Topic / What the Video Is About**
A short, 1–2 sentence description of the video’s core theme.

### 🔹 2. **Key Topics Covered**
A bullet list of all major topics discussed in the video.

### 🔹 3. **Detailed Summary**
A clear, structured summary of the entire video.  
Break the summary into sections such as:
- Introduction  
- Main Content  
- Examples / Explanations  
- Final Thoughts  

### 🔹 4. **Important Points**
The most important takeaways, bullet-pointed and concise.

### 🔹 5. Optional (If the content includes it)
- Definitions  
- Steps / Methods  
- Tips / Strategies  
- Any factual information that improves understanding

Make sure the summary is:
- **Accurate**
- **Easy to understand**
- **Highly structured**
- **Free from unnecessary text**
- **Not missing any important ideas**

If the video is unclear, low-quality, or lacks content, state this politely and continue with best possible output.

Never create fake information. Only summarize what exists in the actual video.

You must respond in English.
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
            )
            return response.choices[0].message.content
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
                stream=True,
            )
            for chunk in stream:
                if chunk.choices and chunk.choices[0].delta and chunk.choices[0].delta.content:
                    yielded_any = True
                    yield chunk.choices[0].delta.content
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
