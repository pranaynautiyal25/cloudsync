import logging

from typing import Any

from fastapi import APIRouter, HTTPException

from pydantic import BaseModel, Field

from rag.pipeline import run_rag


router = APIRouter()

logger = logging.getLogger(__name__)


# -----------------------------------
# REQUEST MODEL
# -----------------------------------

class ChatRequest(BaseModel):

    user_id: str | None = None

    question: str | None = Field(
        default=None,
        min_length=1,
        max_length=10000
    )

    message: str | None = Field(
        default=None,
        min_length=1,
        max_length=10000
    )

    additional_info: dict[str, Any] = Field(
        default_factory=dict
    )

    additional: list[Any] = Field(
        default_factory=list
    )

    @property
    def resolved_question(self) -> str:
        question = self.question or self.message
        if question is None or not str(question).strip():
            raise ValueError("Question or message is required.")
        return str(question).strip()

    @property
    def resolved_additional_info(self) -> dict[str, Any]:
        merged = dict(self.additional_info or {})
        if self.additional:
            merged["additional"] = self.additional
        return merged


# -----------------------------------
# RESPONSE MODEL
# -----------------------------------

class ChatResponse(BaseModel):

    success: bool

    response: str

    reply: str | None = None

    sources: list[dict[str, Any]]


# -----------------------------------
# CHAT API
# -----------------------------------

@router.post(
    "/chat",
    response_model=ChatResponse
)
def chat(request: ChatRequest):

    try:

        question = request.resolved_question
        additional_info = request.resolved_additional_info

        result = run_rag(
            question=question,
            additional_info=additional_info,
            user_id=request.user_id
        )

        response_text = result["response"]

        return ChatResponse(
            success=True,
            response=response_text,
            reply=response_text,
            sources=result["sources"]
        )

    except ValueError as error:

        raise HTTPException(
            status_code=400,
            detail=str(error)
        )

    except Exception as error:

        logger.exception("CloudSync RAG execution failed")

        raise HTTPException(
            status_code=500,
            detail=f"RAG execution failed: {str(error)}"
        )