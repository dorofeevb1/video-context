.PHONY: build test install

install:
	cd extension && npm install

build:
	cd extension && npm run build

test:
	cd extension && npm test
