// Keep mock OAuth registrations and the static server on the same mount.
const mount = process.env.OLD_MASTODON_TEST_CANARY === '1' ? '/old_mastodon/canary/' : '/old_mastodon/';
module.exports = { mount, baseURL: 'http://127.0.0.1:4187' + mount };
