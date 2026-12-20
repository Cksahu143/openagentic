"""Test settings. Set before the app imports so the real secret is never used."""
import os

os.environ.setdefault("BRIDGE_SHARED_SECRET", "test-secret-not-real")
