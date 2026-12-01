.PHONY: install build test serve verify-upstream
install:
	npm ci
build:
	npm run build
test: build
	npm test
serve: build
	npm run serve
verify-upstream:
	npm run verify:upstream
