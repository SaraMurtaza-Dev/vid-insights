from fastapi import APIRouter, HTTPException
from fastapi.responses import StreamingResponse
from pydantic import BaseModel
from services.youtube import extract_video_id, get_transcript
from services.ai import analyze_transcript, stream_analyze_transcript

router = APIRouter()

class VideoRequest(BaseModel):
    url: str

class VideoAnalysis(BaseModel):
    analysis: str

@router.post("/analyze", response_model=VideoAnalysis)
def analyze_video(request: VideoRequest):
    video_id = extract_video_id(request.url)
    if not video_id:
        raise HTTPException(status_code=400, detail="Invalid YouTube URL")
    
    try:
        transcript = get_transcript(video_id)
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Could not retrieve transcript: {str(e)}")
    
    try:
        analysis_result = analyze_transcript(transcript)
        return VideoAnalysis(analysis=analysis_result)
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Analysis failed: {str(e)}")


@router.post("/analyze/stream")
def analyze_video_stream(request: VideoRequest):
    video_id = extract_video_id(request.url)
    if not video_id:
        raise HTTPException(status_code=400, detail="Invalid YouTube URL")

    try:
        transcript = get_transcript(video_id)
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Could not retrieve transcript: {str(e)}")

    return StreamingResponse(
        stream_analyze_transcript(transcript),
        media_type="text/plain; charset=utf-8",
    )
