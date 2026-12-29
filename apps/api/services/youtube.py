import re
import os
from urllib.parse import urlparse, parse_qs
from youtube_transcript_api import YouTubeTranscriptApi

def extract_video_id(url: str) -> str:
    """
    Extracts the video ID from a YouTube URL.
    Supports various formats:
    - https://www.youtube.com/watch?v=VIDEO_ID
    - https://youtu.be/VIDEO_ID
    - https://www.youtube.com/embed/VIDEO_ID
    """
    parsed_url = urlparse(url)
    
    if parsed_url.hostname == 'youtu.be':
        return parsed_url.path[1:]
    
    if parsed_url.hostname in ('www.youtube.com', 'youtube.com'):
        if parsed_url.path == '/watch':
            query_params = parse_qs(parsed_url.query)
            return query_params.get('v', [None])[0]
        if parsed_url.path.startswith(('/embed/', '/v/', '/shorts/')):
            parts = parsed_url.path.split('/')
            if len(parts) >= 3:
                return parts[2]
            
    # Universal regex fallback for robustness
    regex = r"(?:v=|\/)([0-9A-Za-z_-]{11}).*"
    match = re.search(regex, url)
    if match:
        return match.group(1)
            
    return None

def _build_api(use_browser_cookies: bool = True) -> YouTubeTranscriptApi:
    """
    Creates a YouTubeTranscriptApi instance.
    Tries to inject real browser cookies from Chrome/Safari to bypass YouTube IP blocks.
    Falls back to an unauthenticated session if browser cookies are unavailable.
    """
    if use_browser_cookies:
        try:
            import browser_cookie3
            import requests

            session = requests.Session()

            # Try Chrome first, then Safari as fallback
            for browser_fn, name in [
                (browser_cookie3.chrome, "Chrome"),
                (browser_cookie3.safari, "Safari"),
            ]:
                try:
                    jar = browser_fn(domain_name=".youtube.com")
                    session.cookies.update(jar)
                    print(f"Loaded YouTube cookies from {name}.")
                    break
                except Exception as e:
                    print(f"Could not load {name} cookies: {e}")

            return YouTubeTranscriptApi(http_client=session)

        except ImportError:
            print("browser_cookie3 not installed, falling back to unauthenticated.")
        except Exception as e:
            print(f"Could not load browser cookies ({e}), falling back to unauthenticated.")

    return YouTubeTranscriptApi()


def get_transcript(video_id: str) -> str:
    """
    Fetches the transcript for a given YouTube video ID.
    Returns the transcript as a single string.
    Tries an unauthenticated request first for speed, falling back to browser cookies if blocked.
    """
    apis_to_try = [
        lambda: _build_api(use_browser_cookies=False),
        lambda: _build_api(use_browser_cookies=True),
    ]

    last_error = None

    for build_api in apis_to_try:
        try:
            api = build_api()
            transcript_list = api.list(video_id)

            # Try to find English transcript (manual or auto-generated)
            try:
                transcript = transcript_list.find_transcript(['en', 'en-US', 'en-GB'])
            except Exception:
                try:
                    first_transcript = next(iter(transcript_list))
                    if not first_transcript.language_code.startswith('en'):
                        transcript = first_transcript.translate('en')
                    else:
                        transcript = first_transcript
                except StopIteration:
                    raise Exception("This video has no transcripts available.")
                except Exception:
                    transcript = next(iter(transcript_list))

            # Fetch the actual content and combine into one string
            transcript_data = transcript.fetch()
            full_text = " ".join([item.text for item in transcript_data])
            return full_text

        except Exception as e:
            last_error = e
            print(f"Transcript attempt failed: {e}")
            continue

    # All attempts failed
    err_str = str(last_error)
    if "TranscriptsDisabled" in err_str:
        raise Exception("Transcripts are disabled for this video.")
    if "NoTranscriptFound" in err_str:
        raise Exception("No English transcript found and translation failed.")
    raise Exception(f"YouTube Transcript Error: {err_str}")
