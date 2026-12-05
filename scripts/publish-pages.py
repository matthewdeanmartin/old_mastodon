"""Assemble the two GitHub Pages channels. Called only by publish-pages.yml."""

import json
import os
import re
import shutil
import subprocess
import sys
import tarfile
import zipfile
from html import escape
from pathlib import Path
from urllib.error import HTTPError
from urllib.request import Request, urlopen
from urllib.parse import urljoin
from xml.etree import ElementTree


def output(*args, cwd=None):
    return subprocess.check_output(args, cwd=cwd, text=True, encoding="utf-8").strip()


def api(path):
    return json.loads(output("gh", "api", f"repos/{os.environ['GITHUB_REPOSITORY']}/{path}"))


def live_job():
    # A failed or merely staged snapshot must never become production on the
    # next canary push. Resolve the job that actually deployed the live site.
    page = 1
    while deployments := api(f"deployments?environment=github-pages&per_page=30&page={page}"):
        for deployment in deployments:
            statuses = api(f"deployments/{deployment['id']}/statuses?per_page=100")
            for status in statuses:
                if status["state"] == "success":
                    job = re.search(r"/actions/runs/\d+/job/(\d+)/?$", status["log_url"])
                    if not job:
                        raise ValueError("Cannot identify the job that published production")
                    return api(f"actions/jobs/{job[1]}")
        page += 1
    # For a new fork with no successful deployment, canary can be its first
    # page. Refuse to treat an existing site with missing history as empty.
    url = api("pages")["html_url"]
    try:
        with urlopen(Request(url, method="HEAD"), timeout=30):
            raise ValueError(f"{url} already serves a site with no recorded successful deployment")
    except HTTPError as error:
        if error.code != 404:
            raise
    return None


def unpack(artifact_id, dest, scratch):
    if not str(artifact_id).isdecimal():
        raise ValueError("Invalid Actions artifact ID")
    archive = scratch / f"{artifact_id}.zip"
    with archive.open("wb") as stream:
        subprocess.run(["gh", "api", f"repos/{os.environ['GITHUB_REPOSITORY']}/actions/artifacts/{artifact_id}/zip"],
                       stdout=stream, check=True)
    with zipfile.ZipFile(archive) as package, package.open("artifact.tar") as stream, tarfile.open(fileobj=stream, mode="r|") as tar:
        for member in tar:
            parts = Path(member.name).parts
            if (Path(member.name).is_absolute() or any(p in {"..", ".git", ".github"} for p in parts)
                    or not (member.isfile() or member.isdir())):
                raise ValueError(f"Unexpected site archive member {member.name!r}")
            tar.extract(member, dest, filter="data")
    verify_build(dest)


def verify_build(site):
    required = ["index.html", "old-mastodon.json", "signed-in/index.html", "settings/index.html"]
    versions = json.loads(Path("sources.json").read_text(encoding="utf-8"))["versions"]
    for name in [*required, *(f"{v}/index.html" for v in versions)]:
        if not (site / name).is_file():
            raise ValueError(f"Incomplete Pages build: missing {name}")


CANARY_ROBOTS = b'<meta name="robots" content="noindex, nofollow" data-pages-canary>'
PUBLIC_URLS = "<!-- public-page-urls -->"


def mark_canary(site):
    # Stamp the deployed preview, including direct app entry points. Removing this
    # exact byte sequence restores the tested document on promotion.
    for page in site.rglob("*.html"):
        html = page.read_bytes()
        stamped = re.sub(br"<head(?:\s[^>]*)?>", lambda m: m[0] + CANARY_ROBOTS, html, count=1, flags=re.I)
        if stamped != html:
            page.write_bytes(stamped)


def copy_to_production(source, destination):
    if Path(source).suffix == ".html":
        html = Path(source).read_bytes()
        if CANARY_ROBOTS in html:
            Path(destination).write_bytes(html.replace(CANARY_ROBOTS, b"", 1))
            return destination
    return shutil.copy2(source, destination)


def publish_search_urls(site, base):
    manifest = site / "public-pages.json"
    if not manifest.exists():  # A previously tested canary can predate public pages.
        return
    groups = json.loads(manifest.read_text(encoding="utf-8"))
    sitemap = ElementTree.Element("urlset", xmlns="http://www.sitemaps.org/schemas/sitemap/0.9")
    seen = set()
    for group in groups:
        urls = {}
        for lang, route in group.items():
            if route in seen or not re.fullmatch(r"(?:[a-z0-9-]+/)*", route) or route.startswith("canary/"):
                raise ValueError(f"Unexpected public route {route!r}")
            seen.add(route)
            urls[lang] = urljoin(base, route)
        alternates = ""
        if len(group) > 1:
            # Use Google's two-letter Tagalog audience code for the Filipino pages.
            alternate_urls = {("tl" if code == "fil" else code): url for code, url in urls.items()}
            alternates = "\n".join(
                f'<link rel="alternate" hreflang="{escape(lang)}" href="{escape(url)}">'
                for lang, url in {**alternate_urls, "x-default": urls["en"]}.items()
            )
        for lang, route in group.items():
            page = site / route / "index.html"
            html = page.read_text(encoding="utf-8")
            if html.count(PUBLIC_URLS) != 1:
                raise ValueError(f"Missing public URL placeholder in {page}")
            canonical = escape(urls[lang])
            image = escape(urljoin(base, "previews/v1.jpg"))
            head = (f'<link rel="canonical" href="{canonical}">\n<meta property="og:url" content="{canonical}">\n'
                    f'<meta property="og:image" content="{image}">\n{alternates}')
            page.write_text(html.replace(PUBLIC_URLS, head), encoding="utf-8")
            ElementTree.SubElement(ElementTree.SubElement(sitemap, "url"), "loc").text = urls[lang]
    ElementTree.indent(sitemap)
    ElementTree.ElementTree(sitemap).write(site / "sitemap.xml", encoding="utf-8", xml_declaration=True)


def publish_error_page(source, site, base):
    file = source / "404.html"
    if file.is_file():  # Older canaries can still be promoted.
        html = file.read_text(encoding="utf-8")
        # Pages serves this same document at arbitrarily deep missing URLs.
        for attr in ("href", "src"):
            html = html.replace(f'{attr}="./', f'{attr}="{escape(base, quote=True)}')
        (site / "404.html").write_text(html, encoding="utf-8")


def assemble(site, candidate, base=None):
    preview = site / "canary"
    source = candidate if candidate is not None else preview
    if not source.is_dir():
        raise ValueError("Publish a canary before promoting it to production")
    verify_build(source)
    marker = source / "build-commit.txt"
    sha = marker.read_text(encoding="utf-8").strip() if marker.is_file() else ""
    if not re.fullmatch(r"[0-9a-f]{40}", sha):
        raise ValueError("Canary has a missing or invalid build marker")
    if candidate is not None:
        if any((candidate / name).exists() for name in ("canary", "CNAME")):
            raise ValueError("The candidate contains a reserved Pages path")
        mark_canary(candidate)
        if preview.exists():
            shutil.rmtree(preview)
        candidate.rename(preview)
        return sha

    if (preview / "canary").exists():
        raise ValueError("Canary contains a nested canary subtree")
    # Keep the tested channel accessible while replacing all production files,
    # including removing obsolete hashed chunks from the previous production.
    for item in site.iterdir():
        if item.name not in {".git", "canary", "CNAME"}:
            if item.is_dir():
                shutil.rmtree(item)
            else:
                item.unlink()
    shutil.copytree(preview, site, dirs_exist_ok=True, copy_function=copy_to_production)
    if base:
        publish_error_page(site, site, base)
    publish_search_urls(site, base)
    verify_build(site)
    return sha


def main():
    repo = os.environ["GITHUB_REPOSITORY"]
    run = os.environ["GITHUB_RUN_ID"]
    attempt = os.environ["GITHUB_RUN_ATTEMPT"]
    sha = os.environ["GITHUB_SHA"]
    artifact = os.environ.get("CANDIDATE_ARTIFACT")
    if artifact:
        if not artifact.isdecimal():
            raise ValueError("Invalid canary artifact ID")
        info = api(f"actions/artifacts/{artifact}")
        if (str(info["workflow_run"]["id"]) != run or info["workflow_run"]["head_sha"] != sha
                or not re.fullmatch(rf"tested-canary-{re.escape(run)}-[1-9]\d*", info["name"])):
            raise ValueError("Canary artifact must belong to this build")

    scratch = Path(os.environ["RUNNER_TEMP"])
    site = scratch / "pages-site"
    remote = f"https://github.com/{repo}.git"
    # gh supplies GITHUB_TOKEN to Git without embedding it in the remote URL.
    def git(*args, cwd=None):
        return output("git", "-c", "credential.helper=!gh auth git-credential", *args, cwd=cwd)

    job = live_job()
    if git("ls-remote", "--heads", remote, "refs/heads/gh-pages"):
        git("clone", "--filter=blob:none", "--no-checkout", "--single-branch", "--branch", "gh-pages", remote, site)
    else:
        git("init", "--initial-branch=gh-pages", site)
        git("remote", "add", "origin", remote, cwd=site)

    if job:
        prior_run = job["run_id"]
        subject = f"Pages snapshot {prior_run}/{job['run_attempt']}"
        snapshot = git("log", "--all", "-1", "--format=%H", "--grep", f"^{subject}$", cwd=site)
        if snapshot:
            git("read-tree", "--reset", "-u", snapshot, cwd=site)
        elif job["name"] == "deploy" and api(f"actions/runs/{prior_run}")["path"] == ".github/workflows/pages.yml":
            # First migration from the old production-only workflow. Recover the
            # exact files it served. An expired artifact stops this publication.
            log = output("gh", "run", "view", "--job", str(job["id"]), "--log")
            ids = set(re.findall(r'"artifact_id":\s*(\d+)', log))
            if len(ids) != 1:
                raise ValueError("Cannot identify the artifact used by the previous production deployment")
            artifact_id = ids.pop()
            print(f"Seeding production from Pages run {prior_run}, artifact {artifact_id}", flush=True)
            unpack(artifact_id, site, scratch)
        else:
            raise ValueError(f"Missing gh-pages snapshot for deployed run {prior_run}; refusing to replace the site")

    candidate = None
    if artifact:
        candidate = scratch / "tested-build"
        unpack(artifact, candidate, scratch)
        (candidate / "build-commit.txt").write_text(sha + "\n", encoding="utf-8")
    url = api("pages")["html_url"].rstrip("/") + "/"
    published_sha = assemble(site, candidate, url)
    # Serve ownership files at the project root on both canary updates and promotions.
    if url == "https://matthewdeanmartin.github.io/old_mastodon/":
        for file in Path("domain").iterdir():
            if file.is_file():
                shutil.copyfile(file, site / file.name)
    if job is None:
        publish_error_page(site / "canary", site, url + "canary/")
        (site / "index.html").write_text(
            '<!doctype html><meta name="robots" content="noindex, nofollow"><title>Old Mastodon</title><p>Production has not been published. '
            '<a href="./canary/">Open the canary build</a>.</p>\n', encoding="utf-8")
    channel = site / "canary" if candidate else site
    if (channel / "public-pages.json").exists():
        subprocess.run([sys.executable, "-X", "utf8", "scripts/check-shell.py",
                        "canary" if candidate else "published", "--site", str(channel), "--base", url], check=True)
    git("add", "--all", "--force", ".", cwd=site)
    # Git's tracked-file sizes exclude the repository database and count both
    # copies when production and canary contain the same blob.
    tree = git("write-tree", cwd=site)
    size = sum(int(line.split(None, 4)[3]) for line in git("ls-tree", "-rl", tree, cwd=site).splitlines())
    if size > 1_000_000_000:
        raise ValueError(f"Combined site exceeds the Pages 1 GB limit ({size} bytes)")
    git("-c", "user.name=github-actions[bot]", "-c", "user.email=41898282+github-actions[bot]@users.noreply.github.com",
        "commit", "--allow-empty", "-m", f"Pages snapshot {run}/{attempt}", cwd=site)
    git("push", "origin", "HEAD:refs/heads/gh-pages", cwd=site)
    channel_url = url + ("canary/" if artifact else "")
    with Path(os.environ["GITHUB_OUTPUT"]).open("a", encoding="utf-8") as outputs:
        outputs.write(f"channel_url={channel_url}\n")
    with Path(os.environ["GITHUB_STEP_SUMMARY"]).open("a", encoding="utf-8") as summary:
        summary.write(f"Selected [site]({channel_url}) at `{published_sha}` for deployment.\n")


if __name__ == "__main__":
    main()
