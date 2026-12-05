.PHONY: all build check clean

all:
	bundle exec jekyll serve

build:
	bundle exec jekyll build
	ruby _scripts/fingerprint_assets.rb

check: build
	bundle exec htmlproofer ./_site --disable-external

clean:
	rm -r _site/
