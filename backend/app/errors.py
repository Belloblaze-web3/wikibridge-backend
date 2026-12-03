class WikiBridgeError(Exception):
    """Base exception for WikiBridge application."""
    pass


class NotFoundError(WikiBridgeError):
    """Resource not found."""
    pass


class ValidationError(WikiBridgeError):
    """Input validation failed."""
    pass


class ExternalAPIError(WikiBridgeError):
    """External API (Wikimedia) error."""
    def __init__(self, message: str, status_code: int | None = None) -> None:
        super().__init__(message)
        self.status_code = status_code


class CacheError(WikiBridgeError):
    """Cache backend error."""
    pass


class JobError(WikiBridgeError):
    """Background job error."""
    pass


class RepositoryError(WikiBridgeError):
    """Database repository error."""
    pass


class AuthenticationError(WikiBridgeError):
    """Authentication failed."""
    pass


class AuthorizationError(WikiBridgeError):
    """Authorization failed."""
    pass
