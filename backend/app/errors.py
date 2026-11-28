"""Standard error format: {"error": {"code": "snake_case", "message": "human readable"}}"""
from fastapi import Request
from fastapi.responses import JSONResponse


class AppError(Exception):
    """Raise this to return a structured error response."""

    def __init__(self, code: str, message: str, status: int = 400):
        self.code = code
        self.message = message
        self.status = status
        super().__init__(message)


def _error_body(code: str, message: str) -> dict:
    return {"error": {"code": code, "message": message}}


async def app_error_handler(request: Request, exc: AppError) -> JSONResponse:
    return JSONResponse(
        status_code=exc.status,
        content=_error_body(exc.code, exc.message),
    )


# Convenience factories
def not_found(resource: str, name: str = "") -> AppError:
    msg = f"{resource} not found" if not name else f"{resource} '{name}' not found"
    return AppError("not_found", msg, 404)


def conflict(code: str, message: str) -> AppError:
    return AppError(code, message, 409)


def bad_request(code: str, message: str) -> AppError:
    return AppError(code, message, 400)


def unprocessable(code: str, message: str) -> AppError:
    return AppError(code, message, 422)
