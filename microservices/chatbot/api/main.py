from fastapi import FastAPI

from fastapi.middleware.cors import CORSMiddleware

from api.routes import router

from config import CORS_ORIGINS


app = FastAPI(

    title="CloudSync GenAI Backend",

    description="RAG-based AI backend for CloudSync",

    version="1.0.0"

)


# -----------------------------------
# CORS
# -----------------------------------

app.add_middleware(

    CORSMiddleware,

    allow_origins=CORS_ORIGINS,

    allow_credentials=True,

    allow_methods=["*"],

    allow_headers=["*"]

)


# -----------------------------------
# ROUTES
# -----------------------------------

app.include_router(

    router,

    prefix="/api",

    tags=["CloudSync RAG"]

)


# -----------------------------------
# HEALTH CHECK
# -----------------------------------

@app.get("/")
def home():

    return {

        "message": "CloudSync GenAI backend is running",

        "status": "active"

    }


@app.get("/health")
def health():

    return {

        "success": True,

        "service": "CloudSync GenAI",

        "status": "healthy"

    }