"""Serves the web app from the API's own process, so a host needs to run only one thing."""

from pathlib import Path

from fastapi import FastAPI, HTTPException, Request
from fastapi.responses import FileResponse, Response

# Pictures and fonts get a new name when they change. The code keeps its names, so a browser asks
# about it each time, and hears "not changed" in a few bytes.
A_MONTH = {"Cache-Control": "public, max-age=2592000"}
ALWAYS_CHECK = {"Cache-Control": "no-cache"}


def serve_web_app(app: FastAPI, folder: str) -> None:
    """Call this after every other route is added: it answers whatever is left."""
    root = Path(folder).resolve()
    if not (root / "index.html").is_file():
        raise RuntimeError(f"WEB_DIR has no web app in it: {root}")

    @app.api_route("/{path:path}", methods=["GET", "HEAD"], include_in_schema=False)
    async def web_app(request: Request, path: str) -> Response:
        file = (root / (path or "index.html")).resolve()
        if not (file.is_relative_to(root) and file.is_file()):
            if path.startswith("api/") or Path(path).suffix:
                raise HTTPException(status_code=404, detail="Not found")
            # Not a file, so an address inside the app, like /app/orders/7. The app reads it.
            file = root / "app.html"
        headers = A_MONTH if path.startswith(("img/", "fonts/")) else ALWAYS_CHECK
        answer = FileResponse(file, headers=headers, stat_result=file.stat())
        # A proxy that compresses an answer marks its tag as weak, with W/ in front.
        if request.headers.get("if-none-match", "").removeprefix("W/") == answer.headers["etag"]:
            return Response(status_code=304, headers=headers | {"ETag": answer.headers["etag"]})
        return answer
