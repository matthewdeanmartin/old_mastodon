# Classic sprint 3 — Notifications and accessibility

Blue Classic and Purple Classic open filtered notifications in a native column. Requests support pagination, profile links, retry, accept and dismiss. After a decision the column updates its rows and refreshes the pending count.

Moderation warnings show the server explanation and dispute link. Severed-relationship rows describe affected accounts and link to the server’s details. Annual report notifications open a compact report with a post count, most-used hashtag and highlighted post when the report is available.

Both clients announce posting and editing outcomes, expose alerts to assistive technology, identify modal dialogs, and honor reduced motion for automatic and hover playback of GIF videos.

The light gate covers notification rendering in each release, focused Firefox interactions, the production build and the Node unit suite, including the upstream patch inventory. The wider Playwright run, manual screen-reader checks, visual comparisons and canary acceptance remain release checks.

The picker and comparison pages identify v0.1 as **Left Shark**, including the static localized pages.

## Local results

The production build, all 130 Node tests, the upstream snapshot verification and 18 distinct focused Firefox cases passed. The browser checks used the local mock with fixtures for translation and notification requests. The v3 and v4 media-flow screenshots were inspected. Full browser regression and canary testing are deferred to release acceptance.
