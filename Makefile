.PHONY: install build test test-all serve verify-upstream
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
	npm run test:unit
	npm run test:e2e
serve: build
	npm run serve
verify-upstream:
	npm run verify:upstream
