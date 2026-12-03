class WikiBridgeError(Exception):
    """Base exception for WikiBridge application."""


class NotFoundError(WikiBridgeError):
    """Resource not found."""


class ValidationError(WikiBridgeError):
    """Input validation failed."""


class ExternalAPIError(WikiBridgeError):
    """External API (Wikimedia) error."""
    def __init__(self, message: str, status_code: int | None = None) -> None:
        super().__init__(message)
        self.status_code = status_code


class CacheError(WikiBridgeError):
    """Cache backend error."""


class JobError(WikiBridgeError):
    """Background job error."""


class RepositoryError(WikiBridgeError):
    """Database repository error."""


class AuthenticationError(WikiBridgeError):
    """Authentication failed."""


class AuthorizationError(WikiBridgeError):
    """Authorization failed."""
