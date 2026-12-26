.PHONY: build up down restart status logs seed validate smoke k6-version clean

build:
	docker compose build

up:
	docker compose up -d --build

down:
	docker compose down

restart: down up

status:
	docker compose ps

logs:
	docker compose logs -f --tail=100

seed:
	./scripts/seed.sh

validate:
	./scripts/validate.sh

smoke:
	./scripts/smoke-test.sh

k6-version:
	docker compose --profile tools run --rm k6 version

clean:
	docker compose down
