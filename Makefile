.PHONY: install build test test-all serve verify-upstream hosted-up hosted-test hosted-down
install:
	npm ci
	npm run install:v4.3
	npm run install:v4.7
	npm run install:v5
build:
	npm run build
# Unit tests and the quick browser smoke tests.
test: build
	npm test
# Everything, including the full browser suite (about 4 minutes).
test-all: build
	npm run test:a11y
	npm run test:unit
	npm run test:e2e
serve: build
	npm run serve
verify-upstream:
	npm run verify:upstream
# Rehearse docs/HOSTED_MODE.md against a real Mastodon in Docker (docker/hosted-mode).
hosted-up: build
	node scripts/hosted-mode.mjs up
hosted-test:
	node scripts/hosted-mode.mjs test
hosted-down:
	node scripts/hosted-mode.mjs down

.PHONY: localhost-archive
localhost-archive:
	npm run build
	mkdir -p artifacts
	tar --exclude=dist/old-mastodon.json -czf artifacts/old-mastodon-localhost.tar.gz dist scripts/serve.mjs LICENSE
