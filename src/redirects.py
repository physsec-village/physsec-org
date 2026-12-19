from fastapi import APIRouter
from fastapi.responses import RedirectResponse

router = APIRouter()

REDIRECTS = {
    "/card": "/materials/wallet-card",
}


def redirect_to(destination: str):
    async def redirect():
        return RedirectResponse(destination, status_code=307)

    return redirect


for source, destination in REDIRECTS.items():
    router.add_api_route(
        source,
        redirect_to(destination),
        methods=["GET", "HEAD"],
        include_in_schema=False,
    )
