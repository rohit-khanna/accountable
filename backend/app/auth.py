"""Who is signed in: checks the Supabase token sent with each request."""

import re
from functools import lru_cache
from typing import Annotated

import jwt
from fastapi import Depends, Request
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from jwt import PyJWKClient, PyJWKClientConnectionError, PyJWTError

from . import settings
from .records import ApiError

# Supabase signs with this key type. Allowing any other would let a forged token through.
ALGORITHM = "ES256"
AUDIENCE = "authenticated"
KEYS_TIMEOUT_SECONDS = 10
# This computer's clock can be a little behind Supabase's.
CLOCK_LEEWAY_SECONDS = 10

_bearer = HTTPBearer(auto_error=False)
SIGN_IN_MESSAGE = "Sign in to continue."

READ_ONLY_ROLE = "readonly"
READING_METHODS = {"GET", "HEAD", "OPTIONS"}
# POST routes that only read, such as the live previews, so a read-only person can use them.
# backend/tests/test_read_only.py checks that each one is a real POST route.
READ_ONLY_POSTS = {"/api/money/totals", "/api/quotes/preview", "/api/invoices/{invoice_id}/preview"}
# The same routes as patterns for an address: each {name} matches one part of the path, with no slash in it.
_READ_ONLY_POST_PATTERNS = [re.compile(re.sub(r"{\w+}", "[^/]+", path)) for path in READ_ONLY_POSTS]


def issuer() -> str:
    return f"{settings.supabase_url()}/auth/v1"


@lru_cache
def _public_keys(url: str) -> PyJWKClient:
    """Supabase's public keys. The client keeps them for a few minutes, so most requests need no call."""
    return PyJWKClient(url, timeout=KEYS_TIMEOUT_SECONDS)


def token_claims(credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(_bearer)]) -> dict:
    """The claims of the sign-in token. Refuses the request if there isn't a valid one."""
    if credentials is None:
        raise ApiError(401, SIGN_IN_MESSAGE)
    token = credentials.credentials
    try:
        key = _public_keys(f"{issuer()}/.well-known/jwks.json").get_signing_key_from_jwt(token)
        return jwt.decode(
            token,
            key,
            algorithms=[ALGORITHM],
            audience=AUDIENCE,
            issuer=issuer(),
            leeway=CLOCK_LEEWAY_SECONDS,
            options={"require": ["exp", "iss", "aud"]},
        )
    except PyJWKClientConnectionError:
        # Not a bad token: a 401 here would sign everyone out whenever the network drops.
        raise ApiError(503, "Could not check your sign-in. Try again in a moment.") from None
    except PyJWTError:
        raise ApiError(401, SIGN_IN_MESSAGE) from None


Claims = Annotated[dict, Depends(token_claims)]


def current_user(claims: Claims) -> str:
    """The signed-in person's email. Refuses the request if there isn't one."""
    email = claims.get("email")
    if not email:
        raise ApiError(401, SIGN_IN_MESSAGE)
    return email


def is_read_only(claims: dict) -> bool:
    """Only app_metadata counts: people can change their own user_metadata, but only an admin can change this."""
    app_metadata = claims.get("app_metadata")
    return isinstance(app_metadata, dict) and app_metadata.get("role") == READ_ONLY_ROLE


def refuse_read_only_changes(request: Request, claims: Claims) -> None:
    """Refuses a read-only person any request that could change data.

    Every method but GET, HEAD and OPTIONS counts as a change unless it is a POST to a route in
    READ_ONLY_POSTS, so a new route is closed to them by default. The whole address must match.
    """
    if request.method in READING_METHODS or not is_read_only(claims):
        return
    path = request.url.path
    if request.method == "POST" and any(pattern.fullmatch(path) for pattern in _READ_ONLY_POST_PATTERNS):
        return
    raise ApiError(403, "This account is read-only.")


CurrentUser = Annotated[str, Depends(current_user)]
