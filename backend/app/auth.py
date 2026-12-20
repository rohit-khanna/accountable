"""Who is signed in: checks the Supabase token sent with each request."""

from functools import lru_cache
from typing import Annotated

import jwt
from fastapi import Depends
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


def issuer() -> str:
    return f"{settings.supabase_url()}/auth/v1"


@lru_cache
def _public_keys(url: str) -> PyJWKClient:
    """Supabase's public keys. The client keeps them for a few minutes, so most requests need no call."""
    return PyJWKClient(url, timeout=KEYS_TIMEOUT_SECONDS)


def current_user(credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(_bearer)]) -> str:
    """The signed-in person's email. Refuses the request if there isn't one."""
    refused = ApiError(401, "Sign in to continue.")
    if credentials is None:
        raise refused
    token = credentials.credentials
    try:
        key = _public_keys(f"{issuer()}/.well-known/jwks.json").get_signing_key_from_jwt(token)
        claims = jwt.decode(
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
        raise refused from None
    email = claims.get("email")
    if not email:
        raise refused
    return email


CurrentUser = Annotated[str, Depends(current_user)]
