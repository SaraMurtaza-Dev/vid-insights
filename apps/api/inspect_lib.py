from youtube_transcript_api import YouTubeTranscriptApi
import inspect

api = YouTubeTranscriptApi()
print(f"API instance: {api}")
print(f"list method signature: {inspect.signature(api.list)}")
