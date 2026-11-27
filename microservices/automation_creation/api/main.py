import os
import json

from dotenv import load_dotenv
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse

from graph import workflow
from schemas import AutomationRequest

load_dotenv()

app = FastAPI(
    title="CloudSync Agentic Automation",
    description="LangGraph-based multi-cloud resource recommendation and creation",
    version="1.0.0",
)

origins = [
    origin.strip()
    for origin in os.getenv(
        "FRONTEND_ORIGINS",
        "http://localhost:5173,http://localhost:3000",
    ).split(",")
    if origin.strip()
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


def format_sse(event_name, data):
    return (
        f"event: {event_name}\n"
        f"data: {json.dumps(data, default=str)}\n\n"
    )


@app.get("/health")
async def health_check():
    return {
        "status": "running",
        "service": "CloudSync Agentic Automation",
    }


@app.post("/automation/run")
async def automate_run(payload: AutomationRequest):
    return await workflow.ainvoke(payload.model_dump())


@app.post("/automation/stream")
async def automate(payload: AutomationRequest, request: Request):
    initial_state = payload.model_dump()

    async def event_generator():
        final_result = None

        yield format_sse(
            "started",
            {
                "status": "running",
                "message": "CloudSync automation started",
            },
        )

        try:
            async for chunk in workflow.astream(
                initial_state,
                stream_mode="custom",
            ):
                if await request.is_disconnected():
                    return

                event_name = chunk.get("event", "progress")

                if event_name == "creation_success":
                    final_result = chunk.get("instance")

                yield format_sse(event_name, chunk)

            if final_result is None:
                yield format_sse(
                    "error",
                    {
                        "status": "failed",
                        "message": "Workflow ended without an instance creation response",
                    },
                )
            else:
                yield format_sse(
                    "completed",
                    {
                        "status": "success",
                        "message": "Automation completed",
                        "instance": final_result,
                    },
                )
        except Exception as exc:
            yield format_sse(
                "error",
                {
                    "status": "failed",
                    "message": str(exc),
                },
            )

    return StreamingResponse(
        event_generator(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no",
        },
    )
