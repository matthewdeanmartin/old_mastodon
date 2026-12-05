"""Check the built public shell. All commands except 'external' work offline."""

import argparse
from concurrent.futures import ThreadPoolExecutor
from html.parser import HTMLParser
import json
from pathlib import Path
import re
import runpy
import shutil
import tempfile
from time import sleep
from urllib.error import HTTPError, URLError
from urllib.parse import unquote, urldefrag, urljoin, urlsplit
from urllib.request import Request, urlopen
from xml.etree import ElementTree


TEST_BASE = "https://pages.example/project/"


class Document(HTMLParser):
    def __init__(self, file):
        super().__init__()
        self.ids = set()
        self.links = []
        self.head = []
        self.title = ""
        self.lang = None
        self.in_head = self.in_title = False
        self.feed(file.read_text(encoding="utf-8"))
        self.close()

    def handle_starttag(self, tag, attributes):
        a = dict(attributes)
        if tag == "html":
            self.lang = a.get("lang")
        if tag == "head":
            self.in_head = True
        if self.in_head:
            self.head.append((tag, a))
            if tag == "title":
                self.in_title = True
        if a.get("id"):
            self.ids.add(a["id"])
        if tag == "a" and a.get("name"):
            self.ids.add(a["name"])
        for attr in ("href", "src", "poster", "action"):
            if a.get(attr):
                self.links.append(a[attr])
        # A srcset URL may contain commas (especially a data URL). Whitespace
        # starts its optional width/density descriptor; a trailing comma ends it.
        candidates = (a.get("srcset") or "").lstrip(" ,\t\n\r")
        while candidates:
            parts = candidates.split(None, 1)
            url = parts[0]
            self.links.append(url.rstrip(","))
            tail = parts[1] if len(parts) > 1 else ""
            candidates = (tail if url.endswith(",") else tail.partition(",")[2]).lstrip(" ,\t\n\r")

    def handle_endtag(self, tag):
        if tag == "title":
            self.in_title = False
        if tag == "head":
            self.in_head = False

    def handle_data(self, text):
        if self.in_title:
            self.title += text

    def values(self, tag, key, value, attr):
        return [a.get(attr, "") for t, a in self.head if t == tag and a.get(key) == value]

    def robots(self):
        return {token for value in self.values("meta", "name", "robots", "content")
                for token in re.split(r"[\s,]+", value.lower())}


def registry(site):
    return json.loads((site / "public-pages.json").read_text(encoding="utf-8"))


def target_path(site, base, url):
    address = urlsplit(url)
    mount = urlsplit(base)
    path = unquote(address.path)
    if (address.scheme, address.netloc) != (mount.scheme, mount.netloc) or not path.startswith(mount.path):
        raise ValueError(f"outside site mount: {url}")
    relative = path[len(mount.path):]
    if relative.startswith("/") or "\\" in relative or ":" in relative or ".." in relative.split("/"):
        raise ValueError(f"invalid site path: {url}")
    file = site / relative
    if file.is_dir():
        file = file / "index.html"
    if not file.is_file():
        raise ValueError(f"missing file: {url}")
    return file


def shell_links(site, base):
    pages = {route for group in registry(site) for route in group.values()}
    pages.update(("settings/", "signed-in/", "agpl-3.0/", "404.html"))
    client_dirs = json.loads(Path("sources.json").read_text(encoding="utf-8"))["versions"]
    pending = [urljoin(base, route) for route in sorted(pages)]
    checked = set()
    docs, external, assets, errors = {}, {}, set(), set()

    def document(file):
        if file not in docs:
            docs[file] = Document(file)
        return docs[file]

    def check(source, reference):
        try:
            url = urljoin(source, reference)
            address = urlsplit(url)
            if address.scheme in {"data", "mailto", "tel", "blob"}:
                return
            if address.scheme not in {"http", "https"}:
                raise ValueError("unexpected URL scheme")
            if address.netloc != urlsplit(base).netloc:
                external.setdefault(urldefrag(url).url, source)
                return
            file = target_path(site, base, url)
            if file.suffix == ".html" and file not in checked and file.relative_to(site).parts[0] not in client_dirs:
                pending.append(urldefrag(url).url)
            if address.fragment and file.suffix == ".html":
                fragment = unquote(address.fragment)
                if fragment != "top" and fragment not in document(file).ids:
                    raise ValueError("missing fragment")
            if file.suffix in {".css", ".webmanifest"} and file not in assets:
                assets.add(file)
                text = file.read_text(encoding="utf-8")
                if file.suffix == ".css":
                    css = re.sub(r"/\*.*?\*/", "", text, flags=re.S)
                    refs = [a or b for a, b in re.findall(r"""url\(\s*['"]?([^'")]+?)['"]?\s*\)|@import\s+['"]([^'"]+)['"]""", css)]
                else:
                    manifest = json.loads(text)
                    refs = [icon["src"] for icon in manifest.get("icons", [])]
                    refs.extend(manifest[k] for k in ("start_url", "scope") if k in manifest)
                for ref in refs:
                    check(urldefrag(url).url, ref)
        except ValueError as error:
            errors.add(f"{source} -> {reference}: {error}")

    while pending:
        source = pending.pop()
        file = target_path(site, base, source)
        if file in checked:
            continue
        checked.add(file)
        if file.name == "index.html" and not urlsplit(source).path.endswith(("/", "/index.html")):
            source = urljoin(base, file.parent.relative_to(site).as_posix() + "/")
        for ref in document(file).links:
            check(source, ref)
    if errors:
        raise ValueError("\n".join(sorted(errors)))
    print(f"Checked internal links and fragments on {len(checked)} shell pages.")
    return external


def external_status(url):
    for attempt in range(3):
        try:
            # GET also works on hosts that reject HEAD. Only inspect the headers.
            with urlopen(Request(url, headers={"User-Agent": "Old-Mastodon-Link-Checker/1.0"}), timeout=12):
                return None, False
        except HTTPError as error:
            error.close()
            reason = f"HTTP {error.code}"
            if error.code in (404, 410):
                return reason, True
            if error.code not in (408, 429) and error.code < 500:
                break
        except (URLError, OSError) as error:
            reason = str(error)
        if attempt < 2:
            sleep(2 ** attempt)
    return reason, False


def verify_canary(site):
    if (site / "sitemap.xml").exists():
        raise ValueError("Canary has a sitemap")
    for file in site.rglob("*.html"):
        if "noindex" not in Document(file).robots():
            raise ValueError(f"{file}: canary is missing noindex")


def check_error_page(site, assets, base):
    file = site / "404.html"
    if not file.exists():  # Older tested previews can be promoted.
        return
    page = Document(file)
    missing = urljoin(base, "some/deep/missing/bookmark")
    targets = [urljoin(missing, ref) for ref in page.links]
    if base not in targets or "noindex" not in page.robots():
        raise ValueError("404.html must link home from deep URLs and disable indexing")
    for url in targets:
        target_path(assets, base, url)


def is_share_image(file):
    with file.open("rb") as stream:
        header = stream.read(12)
    return (header.startswith((b"\xff\xd8\xff", b"\x89PNG\r\n\x1a\n", b"GIF87a", b"GIF89a"))
            or (header[:4] == b"RIFF" and header[8:] == b"WEBP"))


def verify_search(site, base, assets):
    groups = registry(site)
    urls = [urljoin(base, route) for group in groups for route in group.values()]
    xml = ElementTree.parse(site / "sitemap.xml")
    namespace = "{http://www.sitemaps.org/schemas/sitemap/0.9}"
    entries = [e.text for e in xml.findall(f"{namespace}url/{namespace}loc")]
    if xml.getroot().tag != namespace + "urlset" or sorted(entries) != sorted(set(urls)) or len(urls) != len(set(urls)):
        raise ValueError("Sitemap must contain every public route exactly once")
    for group in groups:
        alternates = []
        if len(group) > 1:
            alternates = [("tl" if lang == "fil" else lang, urljoin(base, route)) for lang, route in group.items()]
            alternates.append(("x-default", urljoin(base, group["en"])))
        for lang, route in group.items():
            url = urljoin(base, route)
            page = Document(target_path(site, base, url))

            def expect(actual, expected, field):
                if actual != expected:
                    raise ValueError(f"{url}: invalid {field}: {actual!r}")

            expect(page.lang, lang, "html lang")
            if {"noindex", "none"} & page.robots():
                raise ValueError(f"{url}: indexing disabled")
            expect(page.values("link", "rel", "canonical", "href"), [url], "canonical")
            actual = [(a.get("hreflang", ""), a.get("href", "")) for t, a in page.head if t == "link" and a.get("rel") == "alternate" and "hreflang" in a]
            expect(sorted(actual), sorted(alternates), "hreflang")
            description = page.values("meta", "name", "description", "content")
            if len(description) != 1 or not description[0].strip() or not page.title.strip():
                raise ValueError(f"{url}: missing page title or description")
            for key, wanted in (("og:url", [url]), ("og:title", [page.title]), ("og:description", description),
                                ("og:type", ["website"])):
                expect(page.values("meta", "property", key, "content"), wanted, key)
            expect(page.values("meta", "name", "twitter:card", "content"), ["summary_large_image"], "share card")
            images = page.values("meta", "property", "og:image", "content")
            if len(images) != 1 or not is_share_image(target_path(assets, base, images[0])):
                raise ValueError(f"{url}: invalid share image")
    print(f"Checked sitemap, indexing, language alternates and share previews on {len(urls)} public pages.")
    check_error_page(site, assets, base)


def rehearse_search(site, base):
    assemble = runpy.run_path(str(Path(__file__).with_name("publish-pages.py")))["assemble"]
    with tempfile.TemporaryDirectory() as temp:
        candidate = Path(temp) / "candidate"
        published = Path(temp) / "site"
        candidate.mkdir()
        published.mkdir()
        # Exercise the publisher on the actual documents. Large binary assets
        # can be checked in place without creating two more client trees.
        for name in ("public-pages.json", "old-mastodon.json"):
            shutil.copyfile(site / name, candidate / name)
        (candidate / "build-commit.txt").write_text("0" * 40, encoding="utf-8")
        for file in site.rglob("*.html"):
            dest = candidate / file.relative_to(site)
            dest.parent.mkdir(parents=True, exist_ok=True)
            shutil.copyfile(file, dest)
        assemble(published, candidate, base)
        verify_canary(published / "canary")
        assemble(published, None, base)
        verify_search(published, base, site)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("mode", choices=["links", "external", "search", "published", "canary"])
    parser.add_argument("--site", type=Path, default=Path("dist"))
    parser.add_argument("--base", default=TEST_BASE)
    parser.add_argument("--warn-unverified", action="store_true",
                        help="Report transient errors and access restrictions without blocking publication")
    args = parser.parse_args()
    base = args.base.rstrip("/") + "/"
    if args.mode in ("links", "external"):
        urls = shell_links(args.site, base)
        if args.mode == "external":
            failures = []
            with ThreadPoolExecutor(max_workers=3) as pool:
                for url, (error, gone) in zip(urls, pool.map(external_status, urls)):
                    if error:
                        message = f"{urls[url]} -> {url}: {error}"
                        if gone or not args.warn_unverified:
                            failures.append(message)
                        else:
                            print("Unverified:", message)
            if failures:
                raise SystemExit("\n".join(failures))
            print(f"Checked {len(urls)} distinct external URLs.")
    elif args.mode == "search":
        rehearse_search(args.site, base)
    elif args.mode == "published":
        verify_search(args.site, base, args.site)
    else:
        verify_canary(args.site)
