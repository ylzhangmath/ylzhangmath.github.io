.PHONY: all build check clean viewer

all: viewer
	bundle exec jekyll serve

viewer:
	ruby _scripts/prepare_pdfjs.rb

build: viewer
	bundle exec jekyll build
	ruby _scripts/fingerprint_assets.rb

check: build
	bundle exec htmlproofer ./_site --disable-external --ignore-files '/pdfjs-[0-9.]+\/web\/viewer\.html$$/'

clean:
	rm -r _site/
