import json
import runpy
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch
from xml.etree import ElementTree


publish = runpy.run_path("scripts/publish-pages.py")
assemble = publish["assemble"]


def build(root, sha):
    paths = ["index.html", "settings/index.html", "signed-in/index.html", "old-mastodon.json", ".nojekyll"]
    versions = json.loads(Path("sources.json").read_text(encoding="utf-8"))["versions"]
    for name in paths + [f"{v}/index.html" for v in versions]:
        target = root / name
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_text(sha, encoding="utf-8")
    (root / "build-commit.txt").write_text(sha + "\n", encoding="utf-8")


def contents(root, exclude=()):
    return {p.relative_to(root): p.read_bytes() for p in root.rglob("*")
            if p.is_file() and p.relative_to(root).parts[0] not in exclude}


class PagesPublishing(unittest.TestCase):
    def test_search_metadata_follows_promotion_and_restores_client_bytes(self):
        with tempfile.TemporaryDirectory() as work:
            site, tested = (Path(work) / name for name in ("site", "tested"))
            build(site, "a" * 40)
            build(tested, "b" * 40)
            groups = [{"en": "", "ar": "ar/"}, {"en": "install/"}]
            (tested / "public-pages.json").write_text(json.dumps(groups), encoding="utf-8")
            routes = ["", "ar/", "install/"]
            for route in routes:
                (tested / route).mkdir(exist_ok=True)
                (tested / route / "index.html").write_text(
                    "<html><head><!-- public-page-urls --></head></html>", encoding="utf-8")
            client = b'<!doctype html>\r\n<html><head>\r\n<title>Mastodon</title></head></html>'
            (tested / "v4/index.html").write_bytes(client)
            base = "https://example.github.io/fork/"
            assemble(site, tested, base)
            preview = site / "canary"
            for route in [*routes, "v4/"]:
                self.assertIn(publish["CANARY_ROBOTS"], (preview / route / "index.html").read_bytes())
            assemble(site, None, base)
            self.assertEqual((site / "v4/index.html").read_bytes(), client)
            self.assertFalse((preview / "sitemap.xml").exists())
            urls = ElementTree.parse(site / "sitemap.xml").findall(".//{*}loc")
            self.assertEqual([url.text for url in urls], [base + route for route in routes])
            for route in routes:
                html = (site / route / "index.html").read_text(encoding="utf-8")
                self.assertNotIn("noindex", html)
                self.assertIn(f'rel="canonical" href="{base}{route}"', html)
                if route == "install/":
                    self.assertNotIn('rel="alternate"', html)
                else:
                    for lang, target in {"ar": "ar/", "en": "", "x-default": ""}.items():
                        self.assertIn(f'hreflang="{lang}" href="{base}{target}"', html)
            # A later rollback/promotion still uses the same tested preview.
            assemble(site, None, base)
            self.assertIn(publish["CANARY_ROBOTS"], (preview / "ar/index.html").read_bytes())

    def test_canary_and_promotion_preserve_the_other_channel(self):
        with tempfile.TemporaryDirectory() as work:
            site, tested = (Path(work) / name for name in ("pages-site", "tested-build"))
            build(site, "a" * 40)
            build(site / "canary", "b" * 40)
            build(tested, "c" * 40)
            (site / "obsolete.js").touch()
            (site / "canary" / "old-preview.js").touch()
            (site / ".git").mkdir()
            (site / ".git" / "HEAD").write_text("ref: refs/heads/gh-pages", encoding="utf-8")
            (site / "CNAME").write_text("custom.example", encoding="utf-8")
            production = contents(site, ["canary"])
            candidate = contents(tested)
            self.assertEqual(assemble(site, tested), "c" * 40)
            self.assertEqual(contents(site, ["canary"]), production)
            self.assertEqual(contents(site / "canary"), candidate)
            self.assertEqual(assemble(site, None), "c" * 40)
            self.assertEqual(contents(site, ["canary", "CNAME", ".git"]), candidate)
            self.assertEqual((site / ".git" / "HEAD").read_text(encoding="utf-8"), "ref: refs/heads/gh-pages")
            self.assertEqual(contents(site / "canary"), candidate)
            self.assertEqual((site / "CNAME").read_text(encoding="utf-8"), "custom.example")

    def test_missing_candidate_files_leave_existing_site_intact(self):
        with tempfile.TemporaryDirectory() as work:
            site, tested = (Path(work) / name for name in ("site", "tested"))
            build(site / "canary", "a" * 40)
            build(tested, "b" * 40)
            (tested / "v4.7/index.html").unlink()
            before = contents(site)
            with self.assertRaisesRegex(ValueError, "Incomplete Pages build"):
                assemble(site, tested)
            self.assertEqual(contents(site), before)

    def test_promotion_requires_a_published_canary_with_a_valid_marker(self):
        with tempfile.TemporaryDirectory() as work:
            site = Path(work)
            build(site, "a" * 40)
            production = contents(site)
            with self.assertRaisesRegex(ValueError, "Publish a canary"):
                assemble(site, None)
            build(site / "canary", "b" * 40)
            marker = site / "canary/build-commit.txt"
            marker.unlink()
            with self.assertRaisesRegex(ValueError, "build marker"):
                assemble(site, None)
            marker.write_text("invalid", encoding="utf-8")
            with self.assertRaisesRegex(ValueError, "build marker"):
                assemble(site, None)
            self.assertEqual(contents(site, ["canary"]), production)

    def test_selects_last_successfully_deployed_run_attempt(self):
        data = {
            "deployments?environment=github-pages&per_page=30&page=1": [{"id": 4}, {"id": 3}, {"id": 2}],
            "deployments/4/statuses?per_page=100": [{"state": "in_progress"}],
            "deployments/3/statuses?per_page=100": [{"state": "failure"}],
            "deployments/2/statuses?per_page=100": [
                {"state": "success", "log_url": "https://github.com/user/repo/actions/runs/10/job/20"}],
            "actions/jobs/20": {"run_id": 10, "run_attempt": 2},
        }
        live_job = publish["live_job"]
        with patch.dict(live_job.__globals__, api=data.__getitem__):
            self.assertEqual(live_job(), data["actions/jobs/20"])
