from contextlib import asynccontextmanager
from typing import AsyncIterator

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.config import settings
from app.db import init_db
from app.errors import AppError, app_error_handler
from app.routers.admin import router as admin_router
from app.routers.ai import router as ai_router
from app.routers.commit import router as commit_router
from app.routers.data import router as data_router
from app.routers.health import router as health_router
from app.routers.parse import router as parse_router
from app.routers.query import router as query_router


@asynccontextmanager
async def lifespan(_: FastAPI) -> AsyncIterator[None]:
    init_db()
    yield


app = FastAPI(
    title="Munim API",
    version="0.2.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.parsed_cors_origins(),
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.add_exception_handler(AppError, app_error_handler)

app.include_router(health_router)
app.include_router(parse_router)
app.include_router(commit_router)
app.include_router(query_router)
app.include_router(data_router)
app.include_router(admin_router)
app.include_router(ai_router)
