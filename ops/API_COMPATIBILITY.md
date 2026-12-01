# API compatibility maintenance

All four frontends are runnable. Use this for live-instance acceptance alongside
[the current hardening candidate](HARDENING.md) and
[automated compatibility reports](MAINTENANCE_AUTOMATION.md).

1. Record the date, instance version from `/api/v2/instance`, app commit and
   browser used. Consult official Mastodon API changelogs and deprecations.
2. Run each version's contract tests and clean locked build separately.
3. On an authorized test account, check OAuth login/logout, timeline pagination,
   threads, notifications, profiles, search and streaming/reconnection. Verify
   media and new status types render safely. Record unavailable capabilities.
4. With permission for test writes, check posting, reply, CW, visibility,
   attachment alt text, favourite/boost and follow/unfollow. Clean up test posts.
5. Repair each version's adapter boundary independently. Add a regression fixture
   for the observed response change; never store access tokens or private posts.
6. Verify server-only links resolve on the signed-in user's instance, and version
   switching does not expose credentials in URLs or break callback routing.
7. Record results and unresolved failures in a dated ops report. Deployment is a
   separate owner-authorized action; keep the previous artifact for rollback.

Do not change historical source baselines as an incidental API repair. Baseline
changes require provenance, license review and visual comparison.
