#!/usr/bin/env python3
"""Refresh required SCS service-worker SHA-256 values from the full app repo.

Run after modifying application files and bumping all release references:
    python tools/refresh-release-digests.py
Validate a release before uploading:
    python tools/refresh-release-digests.py --check
No network access is needed. Missing files cause a hard error.
"""
import argparse
import hashlib
import json
import re
from pathlib import Path

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--root", type=Path, default=Path(__file__).resolve().parent.parent)
    parser.add_argument("--check", action="store_true")
    args = parser.parse_args()
    root = args.root.resolve()
    sw = root / "sw.js"
    source = sw.read_text(encoding="utf-8")
    release = re.search(r"const RELEASE = '([^']+)';", source).group(1)
    required = source.split("const REQUIRED = [", 1)[1].split("];", 1)[0]
    paths = re.findall(r'"\./([^?]+)\?v=([^"]+)"', required)
    if not paths or any(version != release for _, version in paths):
        raise SystemExit("REQUIRED URLs must all use the current RELEASE.")
    digests = {}
    for name, _ in paths:
        path = (root / name).resolve()
        if root not in path.parents or not path.is_file():
            raise SystemExit(f"Required release file missing: {name}")
        data = path.read_bytes()
        if name.endswith("index.html") and f'name="scs-release" content="{release}"'.encode() not in data:
            raise SystemExit(f"HTML release mismatch: {name}")
        digests[name] = hashlib.sha256(data).hexdigest()
    pattern = r"(/\* RELEASE_DIGESTS_START \*/\s*).*?(\s*/\* RELEASE_DIGESTS_END \*/)"
    replacement = json.dumps(digests, indent=2)
    updated, count = re.subn(pattern, lambda m: m.group(1) + replacement + m.group(2), source, flags=re.S)
    if count != 1:
        raise SystemExit("Digest markers missing or duplicated.")
    if args.check:
        if updated != source:
            raise SystemExit("Release digests do not match actual files. Regenerate before upload.")
        print(f"Verified {len(digests)} required files for {release}")
    else:
        sw.write_text(updated, encoding="utf-8")
        print(f"Refreshed {len(digests)} required files for {release}")

if __name__ == "__main__":
    main()
