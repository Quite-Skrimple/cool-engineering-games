#!/usr/bin/env bash
# Builds and starts the whole system on a Linux server that has Docker. Run it again after a "git pull" to update.
#
#   ./deploy.sh http://<public IP or DNS name of this server>
#   ./deploy.sh https://<DNS name of this server>          (also open port 443 in the firewall)
#
# Nothing else needs to be installed: Maven runs inside a container.
set -euo pipefail
cd "$(dirname "$0")"

PUBLIC_URL="${1:-}"
if [[ ! "$PUBLIC_URL" =~ ^https?://[A-Za-z0-9._-]+(:[0-9]+)?$ ]]; then
    echo "usage: ./deploy.sh http://<public IP or DNS name>   or   https://<DNS name>   (no slash at the end)" >&2
    exit 1
fi
HOST="${PUBLIC_URL#*://}"
if [[ "$PUBLIC_URL" == https://* ]]; then
    if [[ "$HOST" == *:* || "$HOST" =~ ^[0-9.]+$ ]]; then
        echo "HTTPS needs a DNS name with no port: certificates are not issued for a bare IP address." >&2
        exit 1
    fi
    # the web server is then only reached by the https container; locally it takes whatever port is free
    PROFILES=https WEB_PORT=127.0.0.1:
else
    PROFILES= WEB_PORT=80
fi
if ! docker compose version >/dev/null 2>&1; then
    echo "Docker with the Compose plugin is required: curl -fsSL https://get.docker.com | sudo sh" >&2
    exit 1
fi

random() { openssl rand -base64 48 | tr -dc 'A-Za-z0-9' | head -c "$1"; }

# Secrets are created once, on the server, and never leave it. (The values in .env.example are public.)
if [[ ! -f .env ]]; then
    umask 077
    cat > .env <<EOF
JWT_SECRET=$(random 48)
BOOTSTRAP_ADMIN_USERNAME=admin
BOOTSTRAP_ADMIN_EMAIL=admin@arizona.edu
BOOTSTRAP_ADMIN_PASSWORD=Aa1-$(random 20)
ARTEMIS_USER=ceg
ARTEMIS_PASSWORD=$(random 32)
TRACING_SAMPLING=1.0
EOF
    echo "Created docker/.env with new random secrets."
fi
if grep -q 'change-me' .env; then
    echo "docker/.env still holds example passwords. Delete it and run this again, or change them." >&2
    exit 1
fi
# the address-dependent settings are rewritten on every run
sed -i '/^PUBLIC_URL=/d; /^SITE_ADDRESS=/d; /^WEB_PORT=/d; /^COMPOSE_PROFILES=/d' .env
printf '%s\n' "PUBLIC_URL=$PUBLIC_URL" "SITE_ADDRESS=$HOST" "WEB_PORT=$WEB_PORT" "COMPOSE_PROFILES=$PROFILES" >> .env

echo "Building the services (the first time downloads the libraries)..."
build() {
    docker run --rm -v "$(cd .. && pwd)":/src -v ceg-maven-repo:/root/.m2 -w /src maven:3.9-eclipse-temurin-25 \
        mvn -B -ntp -q package -Dmaven.test.skip=true -pl '!load-tests' -Daether.connector.http.retryHandler.count=5
}
# library downloads sometimes break off; what already arrived is kept, so trying again carries on from there
build || build || build

echo "Starting..."
compose=(docker compose -f docker-compose.yml -f docker-compose.cloud.yml)
# switching from HTTPS back to HTTP: free port 80 first
[[ -n "$PROFILES" ]] || "${compose[@]}" --profile https rm -sf https >/dev/null 2>&1 || true
"${compose[@]}" up --build -d

echo "Waiting for the gateway..."
for _ in $(seq 1 90); do
    if curl -fsS http://127.0.0.1:8000/actuator/health >/dev/null 2>&1; then
        echo
        if [[ -n "$PROFILES" ]]; then
            echo "Waiting for the HTTPS certificate..."
            secured=no
            for _ in $(seq 1 30); do
                curl -fsS --resolve "$HOST:443:127.0.0.1" "$PUBLIC_URL/actuator/health" >/dev/null 2>&1 && secured=yes && break
                sleep 4
            done
            if [[ $secured == no ]]; then
                echo "The system is running, but no certificate was issued for $HOST." >&2
                echo "Check that ports 80 and 443 are open, then see: ${compose[*]} logs https" >&2
                echo "To carry on without HTTPS:  ./deploy.sh http://$HOST" >&2
                exit 1
            fi
        fi
        echo "Ready: $PUBLIC_URL"
        echo "Administrator password:  grep BOOTSTRAP_ADMIN_PASSWORD $(pwd)/.env"
        exit 0
    fi
    sleep 4
done
echo "The gateway did not become healthy. Look at: docker compose -f docker-compose.yml -f docker-compose.cloud.yml ps" >&2
exit 1
