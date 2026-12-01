"""Copy missing public assets from the exact v2/v3/v4 baseline commits.

Run with python -X utf8. Existing files must match; snapshots are never replaced.
"""
import io
import json
from pathlib import Path, PurePosixPath
import subprocess
import tarfile

root = Path(__file__).resolve().parent.parent
sources = json.loads((root / 'sources.json').read_text(encoding='utf-8'))['versions']
reference = root.parent / 'REFERENCE' / 'mastodon'
for version in ['v2', 'v3', 'v4']:
    commit = sources[version]['commit']
    paths = ['public/emoji', 'public/sounds'] + (['public/ocr'] if version in ['v3', 'v4'] else [])
    archive = subprocess.check_output(['git', '-C', str(reference), 'archive', commit, *paths])
    target = (root / 'upstream' / version).resolve()
    count = 0
    with tarfile.open(fileobj=io.BytesIO(archive)) as tar:
        for entry in tar:
            if entry.isdir():
                continue
            name = PurePosixPath(entry.name)
            if not entry.isfile() or name.is_absolute() or '..' in name.parts:
                raise ValueError(f'Unexpected archive entry: {entry.name}')
            destination = target.joinpath(*name.parts)
            if not destination.resolve().is_relative_to(target):
                raise ValueError('Archive path escaped its snapshot')
            data = tar.extractfile(entry).read()
            if destination.exists() and destination.read_bytes() != data:
                raise ValueError(f'Existing snapshot differs: {destination}')
            destination.parent.mkdir(parents=True, exist_ok=True)
            destination.write_bytes(data)
            count += 1
    print(f'{version}: {count} runtime assets from {commit}')
