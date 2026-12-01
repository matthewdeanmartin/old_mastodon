.PHONY: install build test serve verify-upstream
install:
	npm ci
	npm run install:v4.3
	npm run install:v5
build:
	npm run build
test: build
	npm test
serve: build
	npm run serve
verify-upstream:
	npm run verify:upstream
