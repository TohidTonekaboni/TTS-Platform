from fastapi import Request
from fastapi.openapi.docs import get_swagger_ui_html
from fastapi.responses import HTMLResponse

# Reuse Swagger's download URL so playback never repeats a billable POST.
PLAYER = """
<script>
const docs = document.getElementById("swagger-ui");
new MutationObserver(() => {
    for (const link of docs.querySelectorAll('a[download][href^="blob:"]')) {
        if (!link.download.toLowerCase().endsWith(".mp3")) continue;
        let player = link.previousElementSibling;
        if (!(player instanceof HTMLAudioElement)) {
            player = document.createElement("audio");
            player.controls = true;
            player.preload = "metadata";
            player.style.cssText = "display:block;width:100%;margin-bottom:8px";
            player.setAttribute("aria-label", "Play generated speech");
            link.before(player);
        }
        if (player.src !== link.href) player.src = link.href;
    }
}).observe(docs, {childList: true, subtree: true, attributes: true, attributeFilter: ["href", "download"]});
</script>
"""


def swagger_docs(request: Request) -> HTMLResponse:
    root = request.scope.get("root_path", "").rstrip("/")
    page = get_swagger_ui_html(
        openapi_url=root + request.app.openapi_url,
        title=f"{request.app.title} - Swagger UI",
    )
    return HTMLResponse(page.body.decode().replace("</body>", PLAYER + "</body>"))
