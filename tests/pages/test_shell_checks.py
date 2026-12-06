import json
from pathlib import Path
import runpy
import tempfile
import unittest


checks = runpy.run_path("scripts/check-shell.py")
publish = runpy.run_path("scripts/publish-pages.py")


class ShellChecks(unittest.TestCase):
    def test_links_stop_at_client_entry_and_report_broken_fragments_and_css(self):
        with tempfile.TemporaryDirectory() as temp:
            site = Path(temp)
            for route in ("", "settings/", "signed-in/", "agpl-3.0/", "v3/"):
                (site / route).mkdir(exist_ok=True)
                (site / route / "index.html").touch()
            (site / "404.html").touch()
            (site / "public-pages.json").write_text('[{"en":""}]', encoding="utf-8")
            (site / "v3/index.html").write_text('<a href="stale-client-link">', encoding="utf-8")
            (site / "index.html").write_text(
                '<a href="v3/?layout=advanced">v3</a><a href="settings/#missing">settings</a>'
                '<link rel="stylesheet" href="style.css">', encoding="utf-8")
            (site / "style.css").write_text('a { background: url("absent.png") }', encoding="utf-8")
            with self.assertRaises(ValueError) as caught:
                checks["shell_links"](site, checks["TEST_BASE"])
            self.assertIn("missing fragment", str(caught.exception))
            self.assertIn("absent.png", str(caught.exception))
            self.assertNotIn("stale-client-link", str(caught.exception))

    def test_search_gate_rejects_corrupted_published_output(self):
        base = "https://example.org/a/fork/"
        with tempfile.TemporaryDirectory() as temp:
            site = Path(temp)
            (site / "public-pages.json").write_text(json.dumps([{"en": "", "fr": "fr/"}]), encoding="utf-8")
            (site / "previews").mkdir()
            (site / "previews/v3.jpg").write_bytes(b"\xff\xd8\xff\xe0")
            for code, route in [("en", ""), ("fr", "fr/")]:
                (site / route).mkdir(exist_ok=True)
                (site / route / "index.html").write_text(
                    f'<html lang="{code}"><head><title>{code}</title><meta name="description" content="guide">'
                    f'<meta property="og:title" content="{code}"><meta property="og:description" content="guide">'
                    '<meta property="og:type" content="website"><meta name="twitter:card" content="summary_large_image">'
                    '<!-- public-page-urls --></head></html>', encoding="utf-8")
            publish["publish_search_urls"](site, base)
            verify = checks["verify_search"]
            verify(site, base, site)
            page = site / "fr/index.html"
            html = page.read_text(encoding="utf-8")
            for before, after, reason in [
                    ('rel="canonical"', 'rel="old"', "canonical"),
                    ('hreflang="en"', 'hreflang="fr"', "hreflang"),
                    ('property="og:title"', 'property="old:title"', "og:title"),
                    ('</head>', '<meta name="robots" content="noindex"></head>', "indexing disabled")]:
                with self.subTest(reason=reason), self.assertRaisesRegex(ValueError, reason):
                    page.write_text(html.replace(before, after), encoding="utf-8")
                    verify(site, base, site)
            page.write_text(html, encoding="utf-8")
            with self.assertRaisesRegex(ValueError, "missing noindex"):
                checks["verify_canary"](site / "fr")
            sitemap = site / "sitemap.xml"
            sitemap.write_text(sitemap.read_text(encoding="utf-8").replace("fr/</loc>", "canary/</loc>"), encoding="utf-8")
            with self.assertRaisesRegex(ValueError, "Sitemap"):
                verify(site, base, site)
