.PHONY: serve run stop help check icons

icons:
	node tools/icons.cjs

check:
	node --check tools/touch.cjs
	node --check src/main.js
	node --check src/chef.js
	node --check src/food.js
	node --check src/kitchen.js
	node --check learning-gate.js
	node --check sw.js
	node tools/check.mjs

.DEFAULT_GOAL := help

PORT ?= 7777
HOST ?= localhost

run: serve

serve:
	@python3 -m http.server $(PORT) --bind $(HOST)

stop:
	@lsof -ti:$(PORT) | xargs kill -9 2>/dev/null || echo "No server running on port $(PORT)"

help:
	@echo "Little Chef Academy"
	@echo "  make serve PORT=$(PORT) HOST=$(HOST)"
	@echo "  make check | test-playability | test-touch"

.PHONY: test-playability
test-playability:
	node tools/playability.cjs

.PHONY: test-touch
test-touch:
	node tools/touch.cjs
