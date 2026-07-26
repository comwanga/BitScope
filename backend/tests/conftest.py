from collections.abc import Generator

import pytest

from app.config import get_settings


@pytest.fixture(autouse=True)
def isolate_testclient_host_from_local_settings(
    monkeypatch: pytest.MonkeyPatch,
) -> Generator[None, None, None]:
    """Keep an ignored developer .env from changing the HTTP test contract."""

    monkeypatch.setenv(
        "BACKEND_TRUSTED_HOSTS",
        "localhost,127.0.0.1,testserver,backend,frontend",
    )
    get_settings.cache_clear()
    yield
    get_settings.cache_clear()
