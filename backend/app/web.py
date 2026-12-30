"""Serves the built web app from the API's own process, so a host needs to run only one thing."""

from pathlib import Path

from fastapi import FastAPI, HTTPException
from fastapi.responses import FileResponse

# Vite puts a hash in these names, so a file never changes under the same address.
FOREVER = {"Cache-Control": "public, max-age=31536000, immutable"}
ALWAYS_CHECK = {"Cache-Control": "no-cache"}


def serve_web_app(app: FastAPI, folder: str) -> None:
    """Call this after every other route is added: it answers whatever is left."""
    root = Path(folder).resolve()

    @app.api_route("/{path:path}", methods=["GET", "HEAD"], include_in_schema=False)
    async def web_app(path: str) -> FileResponse:
        file = (root / path).resolve()
        if file.is_relative_to(root) and file.is_file():
            headers = FOREVER if path.startswith("assets/") else ALWAYS_CHECK
            return FileResponse(file, headers=headers)
        if path.startswith(("api/", "assets/")):
            raise HTTPException(status_code=404, detail="Not found")
        # Not a file, so an address inside the app, like /app/orders/7. The app reads it.
        return FileResponse(root / "index.html", headers=ALWAYS_CHECK)
