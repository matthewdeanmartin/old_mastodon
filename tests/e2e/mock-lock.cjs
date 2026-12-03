// mastodon_mock answers some writes with 500 "database is locked" during the full
// suite (../mastodon_mock/bugs/mastodon_mock/bugs.md), which makes these tests
// fail at random. They are switched off (reported as "fixme", not hidden) until
// the mock is fixed. To run them anyway: OLD_MASTODON_MOCK_LOCK_FIXED=1.
const off = !process.env.OLD_MASTODON_MOCK_LOCK_FIXED;
const reason = 'Off until mastodon_mock stops answering 500 "database is locked" (../mastodon_mock/bugs/mastodon_mock/bugs.md)';
exports.skipUntilMockLockFixed = test => test.fixme(off, reason);
