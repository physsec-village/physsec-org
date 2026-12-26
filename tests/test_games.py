import re
from html import unescape
from urllib.parse import parse_qs, urlsplit

from fastapi.testclient import TestClient

from src.main import app


def test_gallery_serves_all_original_levels_on_current_host():
    with TestClient(app) as client:
        gallery = client.get("/games")
        assert gallery.status_code == 200
        assert client.get("/bypass-games/").status_code == 200
        links = [
            unescape(link) for link in re.findall(r'href="(/games/[^"]+)"', gallery.text)
        ]
        assert len(set(links)) == 16
        alarms = [urlsplit(link) for link in links if "alarm.html" in link]
        assert len(alarms) == 10
        for alarm in alarms:
            params = parse_qs(alarm.query)
            assert {"regOK", "regAlarm", "EOLshunt", "EOLseries"} <= params.keys()
        for link in links:
            page = client.get(link)
            assert page.status_code == 200, link
            assert "<script" in page.text
            assert "<title>" in page.text
        # Pre-restoration bookmarks omitted the slash on the second level.
        bookmark = client.get("/games/magnet?lvl=2")
        assert bookmark.url.path == "/games/magnet/"
        assert bookmark.url.query == b"lvl=2"


def test_game_assets_are_served_as_files():
    with TestClient(app) as client:
        for path, signature in {
            "alarm_wire/new/svg.min.js": b"/*!",
            "alarm_wire/new/door_open.png": b"\x89PNG",
            "combo/uv%20pen.png": b"\x89PNG",
            "combo/HID/HID_button_pressed.png": b"\x89PNG",
            "slip/latch-320x232.png": b"\x89PNG",
            "magnet/glb/Door_1.1.glb": b"glTF",
            "magnet/glb/stick-scaled.glb": b"glTF",
            "enterphone/linear.pdf": b"%PDF",
            "enterphone/mircom.pdf": b"%PDF",
        }.items():
            response = client.get("/games/" + path)
            assert response.status_code == 200, path
            assert response.content.startswith(signature), path
        assert client.get("/games/no-such-game.html").status_code == 404
