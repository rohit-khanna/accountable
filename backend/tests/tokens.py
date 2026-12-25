"""Sign-in tokens for the tests, signed with a key made for this run. The real app never trusts it."""

import json
import time

import jwt
from cryptography.hazmat.primitives.asymmetric import ec
from jwt.algorithms import ECAlgorithm

KEY_ID = "test-key"
HOUR_SECONDS = 3600
# The test person with the read-only role, as Supabase would put it in their app_metadata.
READ_ONLY_EMAIL = "readonly@example.com"
READ_ONLY_METADATA = {"role": "readonly"}

private_key = ec.generate_private_key(ec.SECP256R1())
_public_jwk = json.loads(ECAlgorithm.to_jwk(private_key.public_key()))
JWKS = {"keys": [{**_public_jwk, "kid": KEY_ID, "alg": "ES256", "use": "sig"}]}


def make_token(person: str, supabase_url: str, key=private_key, algorithm: str = "ES256", **claims) -> str:
    """A token like Supabase's. Claims given here replace the usual ones; None leaves one out."""
    now = int(time.time())
    usual = {
        "sub": f"user-{person}",
        "email": person,
        "iss": f"{supabase_url}/auth/v1",
        "aud": "authenticated",
        "role": "authenticated",
        "iat": now,
        "exp": now + HOUR_SECONDS,
    }
    payload = {name: value for name, value in {**usual, **claims}.items() if value is not None}
    return jwt.encode(payload, key, algorithm=algorithm, headers={"kid": KEY_ID})
