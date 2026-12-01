"""Run the pinned mastodon_mock with IDs too large for JavaScript numbers.

The mock normally uses millisecond IDs, which hide precision bugs in old UIs.
Only its test ID counter is changed; its real HTTP routes, database, OAuth,
validation and serializers run unchanged. Keep this shim in sync with the
mock-server commit pinned in the Pages workflow.
"""

from itertools import count

import mastodon_mock.ids as mock_ids
from mastodon_mock.cli import main

mock_ids._counter = count(115999999999999991)

if __name__ == "__main__":
    raise SystemExit(main())
