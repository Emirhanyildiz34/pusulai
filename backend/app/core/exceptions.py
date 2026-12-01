"""Custom exception hierarchy for clean error handling across layers.

Services raise these; the global handler in main.py converts them to HTTP responses.
This keeps HTTP concerns out of business logic.
"""

from typing import Any


class AppError(Exception):
    """Base application error."""

    def __init__(self, message: str = "Bir hata oluştu", code: str = "APP_ERROR", status_code: int = 500, detail: Any = None):
        self.message = message
        self.code = code
        self.status_code = status_code
        self.detail = detail
        super().__init__(message)


class NotFoundError(AppError):
    def __init__(self, resource: str = "Kaynak", message: str | None = None):
        super().__init__(
            message=message or f"{resource} bulunamadı",
            code="NOT_FOUND",
            status_code=404,
        )


class ConflictError(AppError):
    def __init__(self, message: str = "Bu kayıt zaten mevcut"):
        super().__init__(message=message, code="CONFLICT", status_code=409)


class ForbiddenError(AppError):
    def __init__(self, message: str = "Bu işlem için yetkiniz yok", code: str = "FORBIDDEN"):
        super().__init__(message=message, code=code, status_code=403)


class UnauthorizedError(AppError):
    def __init__(self, message: str = "Giriş yapmanız gerekiyor"):
        super().__init__(message=message, code="UNAUTHORIZED", status_code=401)


class RateLimitError(AppError):
    def __init__(self, message: str = "Çok fazla istek gönderdiniz. Lütfen daha sonra tekrar deneyin."):
        super().__init__(message=message, code="RATE_LIMIT", status_code=429)


class SubscriptionRequiredError(ForbiddenError):
    def __init__(self, required_tier: str, current_tier: str):
        super().__init__(
            message=f"Bu özellik için {required_tier} üyelik gerekiyor. Mevcut üyeliğiniz: {current_tier}",
            code="SUBSCRIPTION_REQUIRED",
        )


class TestLimitExceededError(ForbiddenError):
    def __init__(self, daily_limit: int, tier: str):
        super().__init__(
            message=f"Günlük test limitiniz doldu ({daily_limit}). Üyeliğinizi yükselterek daha fazla test çözebilirsiniz.",
            code="TEST_LIMIT_EXCEEDED",
        )
