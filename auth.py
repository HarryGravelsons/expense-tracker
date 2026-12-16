import hashlib
import hmac
import os

def hash_password(password):
    """Return (salt, hash) for a new password, both as hex strings."""
    salt = os.urandom(16).hex()
    password_hash = _derive_hash(password, salt)
    return salt, password_hash

def verify_password(password, salt, expected_hash):
    """Return True if the password matches the stored salt and hash."""
    actual_hash = _derive_hash(password, salt)
    return hmac.compare_digest(actual_hash, expected_hash)

def _derive_hash(password, salt):
    """Turn a password and salt into a hex hash using PBKDF2."""
    derived = hashlib.pbkdf2_hmac("sha256", password.encode(), bytes.fromhex(salt), 100_000)
    return derived.hex()
