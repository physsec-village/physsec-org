import unittest
from xml.etree import ElementTree

from fastapi.testclient import TestClient

from src.main import app


class RouteStatusTests(unittest.TestCase):
    def test_accessibility_semantics_are_rendered(self):
        with TestClient(app) as client:
            home = client.get("/").text
            games = client.get("/games").text
            talks = client.get("/talks").text
            volunteer = client.get("/forms/volunteer").text
            contact = client.get("/contact").text
            missing = client.get("/missing").text

        self.assertIn('aria-controls="mobileMenu"', home)
        self.assertIn('aria-expanded="false"', home)
        self.assertIn('id="faq-answer-1" role="region"', home)
        self.assertIn('aria-controls="alarm-levels"', games)
        self.assertIn('<label class="visually-hidden" for="searchInput">', talks)
        self.assertIn('aria-live="polite"', talks)
        self.assertEqual(volunteer.count("<fieldset"), 2)
        self.assertIn('id="volFormError" class="form-error" role="alert"', volunteer)
        self.assertNotIn("alert(", volunteer)
        self.assertIn('id="contactFormError" class="form-error" role="alert"', contact)
        self.assertNotIn("console.log", contact)
        self.assertNotIn("alert(", contact)
        self.assertEqual(missing.count("<main"), 1)

    def test_home_has_search_and_social_metadata(self):
        with TestClient(app) as client:
            response = client.get("/")

        self.assertIn(
            "Physical Security Village | Hands-On Security Education", response.text
        )
        self.assertIn(
            '<link rel="canonical" href="https://physsec.org/"', response.text
        )
        self.assertIn('property="og:description"', response.text)

    def test_robots_and_sitemap_are_served(self):
        with TestClient(app) as client:
            robots = client.get("/robots.txt")
            sitemap = client.get("/sitemap.xml")

        self.assertEqual(robots.status_code, 200)
        self.assertIn("Sitemap: https://physsec.org/sitemap.xml", robots.text)
        self.assertEqual(sitemap.status_code, 200)
        self.assertEqual(sitemap.headers["content-type"], "application/xml")
        self.assertIn("<loc>https://physsec.org/forms/volunteer</loc>", sitemap.text)
        self.assertIn("<loc>https://physsec.org/games</loc>", sitemap.text)

    def test_games_page_is_linked_and_indexable(self):
        with TestClient(app) as client:
            home = client.get("/").text
            content = client.get("/content").text
            for path in ("/games", "/games/", "/bypass-games/"):
                games = client.get(path)
                self.assertEqual(games.status_code, 200)
                self.assertIn('<meta name="robots" content="index,follow"', games.text)
                self.assertIn(
                    '<link rel="canonical" href="https://physsec.org/games"', games.text
                )

        link = '<a href="http://testserver/games">Games</a>'
        for section, end in (
            ("nav-links", "</ul>"),
            ("mobile-menu", "</div>"),
            ("footer-links", "</div>"),
        ):
            with self.subTest(section=section):
                block = home.split(f'class="{section}"', 1)[1].split(end, 1)[0]
                self.assertIn(link, block)
        self.assertIn('href="http://testserver/games" class="content-card-link"', content)
        self.assertIn("Launch games", content)

    def test_healthz_is_served(self):
        with TestClient(app) as client:
            response = client.get("/healthz")

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.text, "ok")

    def test_missing_page_returns_404(self):
        with TestClient(app) as client:
            response = client.get("/definitely-missing")

        self.assertEqual(response.status_code, 404)
        self.assertIn("text/html", response.headers["content-type"])

    def test_missing_static_file_returns_404(self):
        with TestClient(app) as client:
            response = client.get("/static/definitely-missing.css")

        self.assertEqual(response.status_code, 404)

    def test_game_thumbnails_are_served_locally(self):
        thumbnail_paths = (
            "/static/images/games/slip-thumbnail.webp",
            "/static/images/games/enterphone-thumbnail.webp",
        )
        with TestClient(app) as client:
            for path in thumbnail_paths:
                with self.subTest(path=path):
                    response = client.get(path)
                    self.assertEqual(response.status_code, 200)
                    self.assertEqual(response.headers["content-type"], "image/webp")


def test_disabled_store_needs_no_database_and_is_not_public(monkeypatch):
    monkeypatch.setenv("STORE_ENABLED", "false")
    monkeypatch.delenv("DATABASE_URL")

    with TestClient(app) as client:
        health = client.get("/healthz")
        readiness = client.get("/readyz")
        home = client.get("/")
        sitemap = client.get("/sitemap.xml")
        store = client.get("/store")
        webhook = client.post("/store/webhook", content=b"{}")

    assert health.status_code == 200
    assert readiness.status_code == 200
    assert readiness.text == "ready"
    assert '/store">Store</a>' not in home.text
    assert home.text.count('aria-disabled="true"') >= 3
    assert home.text.count('<span class="disabled-label">Store</span>') == 3
    assert home.text.count('<span class="disabled-state">Soon</span>') == 3
    assert "<loc>https://physsec.org/store</loc>" not in sitemap.text
    assert store.status_code == 404
    assert webhook.status_code == 404


def test_card_redirect_works_without_store(monkeypatch):
    monkeypatch.setenv("STORE_ENABLED", "false")
    with TestClient(app, follow_redirects=False) as client:
        for method in ("GET", "HEAD"):
            response = client.request(method, "/card?destination=https://example.com")
            assert response.status_code == 307
            assert response.headers["location"] == "/materials/wallet-card"

        guide = client.get(response.headers["location"])
        assert guide.status_code == 200
        assert "Bypass &amp; Measurement Wallet Card" in guide.text
        assert guide.text.count("<li><strong>") == 27
        assert "Large Latch Slip" in guide.text
        assert "RFID Blocker" in guide.text
        svg_path = "/static/materials/wallet-card.svg"
        assert f'src="{svg_path}"' in guide.text
        card = ElementTree.fromstring(client.get(svg_path).content)
        highlights = card.find(".//*[@id='features']")
        assert [shape.get("id") for shape in highlights] == [
            f"tool-{number}" for number in range(1, 28)
        ]
        pdf_path = "/static/materials/wallet-card-v2.0.pdf"
        assert f'href="{pdf_path}" download' in guide.text
        assert f'<a href="{pdf_path}">' in guide.text
        preview_path = "/static/materials/wallet-card-v2.0.png"
        assert f'src="{preview_path}"' in guide.text
        preview = client.get(preview_path)
        assert preview.status_code == 200
        assert preview.headers["content-type"] == "image/png"
        pdf = client.get(pdf_path)
        assert pdf.status_code == 200
        assert pdf.headers["content-type"] == "application/pdf"
        assert pdf.content.startswith(b"%PDF-")
        assert client.post("/card").status_code == 405
        assert client.get("/card/missing").status_code == 404
