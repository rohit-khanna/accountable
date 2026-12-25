"""A small stand-in for Supabase Auth, for the end-to-end tests and ui-check. It runs on this computer only.

It signs in any example.com email with one test password. Its key is made each time it starts, and the
deployed app trusts only the real Supabase project's keys, so these sign-ins work nowhere else.
"""

import time
from uuid import uuid4

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, Response
from pydantic import BaseModel

from backend.app.settings import supabase_url

from .tokens import HOUR_SECONDS, JWKS, READ_ONLY_EMAIL, READ_ONLY_METADATA, make_token

TEST_PASSWORD = "test-password"

app = FastAPI()
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"])
# Which person each refresh token belongs to.
refresh_tokens: dict[str, str] = {}


class SignIn(BaseModel):
    email: str = ""
    password: str = ""
    refresh_token: str = ""


@app.get("/auth/v1/.well-known/jwks.json")
def public_keys():
    return JWKS


@app.post("/auth/v1/token")
def sign_in(grant_type: str, body: SignIn):
    if grant_type == "refresh_token":
        email = refresh_tokens.pop(body.refresh_token, None)
    else:
        known = body.email.endswith("@example.com") and body.password == TEST_PASSWORD
        email = body.email if known else None
    if email is None:
        return JSONResponse({"code": "invalid_credentials", "message": "Invalid login credentials"}, status_code=400)
    refresh_token = uuid4().hex
    refresh_tokens[refresh_token] = email
    app_metadata = READ_ONLY_METADATA if email == READ_ONLY_EMAIL else {}
    return {
        "access_token": make_token(email, supabase_url(), app_metadata=app_metadata),
        "token_type": "bearer",
        "expires_in": HOUR_SECONDS,
        "expires_at": int(time.time()) + HOUR_SECONDS,
        "refresh_token": refresh_token,
        "user": {
            "id": f"user-{email}",
            "email": email,
            "aud": "authenticated",
            "role": "authenticated",
            "app_metadata": app_metadata,
        },
    }


@app.post("/auth/v1/logout")
def sign_out():
    return Response(status_code=204)
