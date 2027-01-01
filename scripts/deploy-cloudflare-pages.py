#!/usr/bin/env python3
"""Direct-upload deploy of dist/ to the dadmor-test Cloudflare Pages project.

Production only: refuses any branch other than main, so preview/updates
builds can never deploy. Standard library only, no extra dependencies.

69 cover/img files exist only in the current Pages deployment (they were
never in git, see scripts/preserved-assets.json). Their asset hashes are
merged into every new manifest so those live URLs keep working. If
Cloudflare ever reports one of those hashes missing from the asset store
this script fails loudly instead of silently dropping the files; re-upload
them from the VPS backup first.

Required env: CLOUDFLARE_API_TOKEN (Pages Write, account scoped),
CLOUDFLARE_ACCOUNT_ID. Optional: CF_PAGES_PROJECT (default dadmor-test),
CF_PAGES_BRANCH (default main), GITHUB_SHA.
"""
import base64
import hashlib
import json
import mimetypes
import os
import sys
import urllib.error
import urllib.request
import uuid

API = "https://api.cloudflare.com/client/v4"
SPECIAL = {"/_worker.js", "/_headers", "/_redirects", "/_routes.json"}
CONTENT_TYPES = {
    ".html": "text/html; charset=utf-8",
    ".xml": "application/xml; charset=utf-8",
    ".txt": "text/plain; charset=utf-8",
    ".js": "application/javascript; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".json": "application/json; charset=utf-8",
    ".webp": "image/webp",
    ".woff2": "font/woff2",
}


def fail(msg):
    print(f"deploy failed: {msg}", file=sys.stderr)
    sys.exit(1)


def api_call(method, path, token, body=None, raw=None, content_type="application/json"):
    data = raw if raw is not None else (json.dumps(body).encode() if body is not None else None)
    req = urllib.request.Request(
        API + path, data=data, method=method,
        headers={"Authorization": "Bearer " + token, "Content-Type": content_type},
    )
    try:
        with urllib.request.urlopen(req, timeout=300) as resp:
            return resp.status, json.loads(resp.read() or b"{}")
    except urllib.error.HTTPError as e:
        try:
            return e.code, json.loads(e.read() or b"{}")
        except Exception:
            return e.code, {"errors": [{"message": "unreadable error body"}]}


def collect(dist):
    manifest, by_hash = {}, {}
    for root, _dirs, names in os.walk(dist):
        for name in names:
            full = os.path.join(root, name)
            rel = "/" + os.path.relpath(full, dist).replace(os.sep, "/")
            if rel in SPECIAL:
                continue
            data = open(full, "rb").read()
            digest = hashlib.sha256(data).hexdigest()[:32]
            manifest[rel] = digest
            by_hash.setdefault(digest, (rel, data))
    return manifest, by_hash


def main():
    dry_run = "--dry-run" in sys.argv
    dist = next((a for a in sys.argv[1:] if not a.startswith("-")), "dist")
    branch = os.environ.get("CF_PAGES_BRANCH", "main")
    if branch != "main":
        fail(f"refusing to deploy branch {branch!r}: production deploys are main only")
    if not os.path.isdir(dist):
        fail(f"dist directory not found: {dist} (run npm run build:all first)")
    for special in ("_worker.js", "_headers", "_redirects"):
        if not os.path.isfile(os.path.join(dist, special)):
            fail(f"dist/{special} missing: it must come from public/{special}")

    manifest, by_hash = collect(dist)
    preserved_path = os.path.join(os.path.dirname(os.path.abspath(__file__)), "preserved-assets.json")
    preserved = json.load(open(preserved_path))
    merged = 0
    for rel, digest in preserved.items():
        if rel not in manifest:
            manifest[rel] = digest
            merged += 1
    print(f"manifest entries: {len(manifest)} (dist files {len(manifest) - merged}, preserved merged {merged})")
    if dry_run:
        print("dry run: no network calls made")
        return

    token = os.environ.get("CLOUDFLARE_API_TOKEN", "")
    account = os.environ.get("CLOUDFLARE_ACCOUNT_ID", "")
    if not token or not account:
        fail("CLOUDFLARE_API_TOKEN and CLOUDFLARE_ACCOUNT_ID secrets are not set in GitHub Actions")
    project = os.environ.get("CF_PAGES_PROJECT", "dadmor-test")

    status, out = api_call("GET", f"/accounts/{account}/pages/projects/{project}/upload-token", token)
    if not out.get("success"):
        fail(f"upload-token HTTP {status}: {json.dumps(out.get('errors'))[:500]}")
    jwt = out["result"]["jwt"]

    hashes = sorted(set(manifest.values()))
    status, out = api_call("POST", "/pages/assets/check-missing", jwt, {"hashes": hashes})
    if not out.get("success"):
        fail(f"check-missing HTTP {status}: {json.dumps(out.get('errors'))[:500]}")
    missing = out["result"]
    stranded = [h for h in missing if h not in by_hash]
    if stranded:
        paths = [p for p, h in preserved.items() if h in stranded]
        fail(f"{len(stranded)} preserved asset hashes are gone from the Pages asset store, "
             f"re-upload these files before deploying: {paths}")
    print(f"assets: {len(hashes)} unique, {len(missing)} to upload")

    batch, size, uploaded = [], 0, 0

    def flush():
        nonlocal batch, size, uploaded
        if not batch:
            return
        status, out = api_call("POST", "/pages/assets/upload", jwt, batch)
        if not out.get("success"):
            fail(f"asset upload HTTP {status}: {json.dumps(out.get('errors'))[:500]}")
        uploaded += len(batch)
        batch, size = [], 0

    for digest in missing:
        rel, data = by_hash[digest]
        ext = os.path.splitext(rel)[1].lower()
        ct = CONTENT_TYPES.get(ext) or mimetypes.guess_type(rel)[0] or "application/octet-stream"
        batch.append({"key": digest, "value": base64.b64encode(data).decode(),
                      "metadata": {"contentType": ct}, "base64": True})
        size += len(data)
        if size > 20 * 1024 * 1024 or len(batch) >= 100:
            flush()
    flush()
    print(f"uploaded {uploaded} assets")

    status, out = api_call("POST", "/pages/assets/upsert-hashes", jwt, {"hashes": hashes})
    if not out.get("success"):
        fail(f"upsert-hashes HTTP {status}: {json.dumps(out.get('errors'))[:500]}")

    boundary = "----dadmor" + uuid.uuid4().hex

    def field(name, value, filename=None, ctype=None):
        disp = f'Content-Disposition: form-data; name="{name}"'
        if filename:
            disp += f'; filename="{filename}"'
        head = f"--{boundary}\r\n{disp}\r\n"
        if ctype:
            head += f"Content-Type: {ctype}\r\n"
        return head.encode() + b"\r\n" + (value if isinstance(value, bytes) else value.encode()) + b"\r\n"

    parts = [field("manifest", json.dumps(manifest)), field("branch", "main")]
    if os.environ.get("GITHUB_SHA"):
        parts.append(field("commit_hash", os.environ["GITHUB_SHA"]))
        parts.append(field("commit_message", "GitHub Actions deploy from main"))
    for special, ctype in (("_worker.js", "application/javascript+module"),
                           ("_headers", "text/plain"), ("_redirects", "text/plain")):
        parts.append(field(special, open(os.path.join(dist, special), "rb").read(), special, ctype))
    body = b"".join(parts) + f"--{boundary}--\r\n".encode()
    status, out = api_call("POST", f"/accounts/{account}/pages/projects/{project}/deployments",
                           token, raw=body, content_type=f"multipart/form-data; boundary={boundary}")
    if not out.get("success"):
        fail(f"deployment HTTP {status}: {json.dumps(out.get('errors'))[:800]}")
    result = out["result"]
    print(f"deployment id: {result.get('id')}")
    print(f"deployment url: {result.get('url')}")
    print(f"environment: {result.get('environment')}")
    if result.get("environment") != "production":
        fail("deployment did not land in production environment")


if __name__ == "__main__":
    main()
