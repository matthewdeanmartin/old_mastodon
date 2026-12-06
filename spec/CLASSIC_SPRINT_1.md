# Classic sprint 1 — Reading quotes

Blue Classic and Purple Classic import an accepted quote into their existing status and account stores. The parent retains the target ID so edits and deletions reach the card. An embedded copy cannot supersede a newer edit or an explicit status in the same response.

- Render one native post card inside the parent’s content warning. Apply the viewer’s filters to the quoted post in the current timeline or thread.
- Link to deeper quotes and show localized placeholders for pending, revoked, rejected, blocked and unavailable targets.
- Strip the server’s inline quote fallback when rendering the card. Preserve the existing handoff for unsupported media.

The focused gate exercises both status importers, approval states, streaming-style edits and deletion in `tests/unit/classic-quote-reading.test.mjs`. The Firefox quote and hardening cases cover the detailed card, revocation, blocked content and unsupported media.
