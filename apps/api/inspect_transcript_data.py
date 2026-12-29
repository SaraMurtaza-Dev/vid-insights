from youtube_transcript_api import YouTubeTranscriptApi

def inspect_data():
    video_id = "jNQXAC9IVRw" # Me at the zoo
    try:
        ytt_api = YouTubeTranscriptApi()
        transcript_list = ytt_api.list(video_id)
        transcript = next(iter(transcript_list))
        data = transcript.fetch()
        
        print(f"Type of data: {type(data)}")
        if len(data) > 0:
            first_item = data[0]
            print(f"Type of first item: {type(first_item)}")
            print(f"Dir of first item: {dir(first_item)}")
            try:
                print(f"Text content: {first_item.text}")
            except AttributeError:
                print("No 'text' attribute")
    except Exception as e:
        print(f"Error: {e}")

if __name__ == "__main__":
    inspect_data()
