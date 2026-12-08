# Cool Engineering Games

A CoolMathGames-style arcade of short, engineering-themed browser games, built as a set of cloud-native microservices.

> **Phase 1** (canonical data model, REST CRUD, Docker, `dev`/`prod` config) is in place and still passes its tests.
> **Phase 2** adds security (registration, login, roles, password reminder), a bearer token that travels across services, service discovery, a gateway in front of everything, and a Gatling stress test. See [Security](#security), [Stress test](#stress-test-scalability-and-resilience) and [Postman](#postman).
> **Phase 3** adds JMS messaging between the services, distributed tracing with a trace viewer, and a one-command deployment to a Linux server. See [Messaging](#messaging-jms), [Tracing](#distributed-tracing) and [Deploying to a server](#deploying-to-a-server).

## Quick start

You need Java 25, Maven 3.9+, Docker with Compose, and at least 6 GB of memory available to Docker (the running stack uses about 3.5 GB). Node 18+ is only needed for the optional command-line Postman run. Port 8000 must be free: the gateway and the website both rely on it.

```bash
git clone https://github.com/Quite-Skrimple/cool-engineering-games.git
cd cool-engineering-games
cp docker/.env.example docker/.env      # the example values work as they are for a demo
mvn package -DskipTests                 # builds the jars the Docker images copy in
cd docker
docker compose up --build -d
```

The first start downloads images and takes a few minutes. `docker compose ps` shows every service as `healthy` when it is ready (the gateway starts last). Then:

- **Open the app:** visit [http://localhost:5500](http://localhost:5500). The `frontend` container serves the player-facing site and talks to the gateway on port 8000.
- **Play:** sign in and pick one of the six [games](#the-games) in the catalog.
- **Log in** as `admin` with the password from `docker/.env` (`change-me-Admin-123` if you kept the example). Registering a new account creates a player.
- **Run the whole API check:** import the two files in `postman/` (see [Postman](#postman)), or from the repository root run `npx newman run postman/cool-engineering-games.postman_collection.json -e postman/cool-engineering-games.postman_environment.json --env-var adminPassword=change-me-Admin-123`. All 155 assertions should pass.
- **See the messages and the traces:** the broker console and Zipkin (below).
- **Run the stress test:** see [Stress test](#stress-test-scalability-and-resilience).
- **Stop everything:** `docker compose down` (add `-v` to also delete the data).

| URL | What |
|---|---|
| http://localhost:8000 | The gateway: the only door to the API |
| http://localhost:5500 | Cool Engineering Games frontend |
| http://localhost:8761 | Eureka dashboard: every registered service instance |
| http://localhost:8025 | Mailpit: the inbox that receives password reset emails |
| http://localhost:8888 | Config server |
| http://localhost:9411 | Zipkin: search the traces, see which service calls which (this machine only) |
| http://localhost:8161 | ActiveMQ Artemis console: topics, subscriptions, message counts (this machine only; log in with `ARTEMIS_USER` / `ARTEMIS_PASSWORD`, `ceg` / `change-me-Broker-123` by default) |

## The games

Six small browser games come with the website, in `frontend/games/` (plain HTML and JavaScript, no libraries). They are listed in a new catalog by `game-catalog-service` (`db/starter/R__starter_games.sql`, run once per database), and behave like any other listing: players comment on, like and save them, and an administrator can edit or delete them.

| Game | The engineering in it |
|---|---|
| Bridge Builder | Truss analysis (direct stiffness method): joints that move freely, tension, buckling |
| Logic Gate Lab | Truth tables, up to a full adder |
| Gear Train | Compound gear ratios and direction of rotation |
| Pipe Flow | Connected networks with no leaks, against the clock |
| Packet Router | Shortest paths and re-routing around failed links |
| Orbit Insertion | Two-body orbital mechanics: apoapsis, periapsis, transfer burns |

### Where each Phase 3 requirement lives

| Requirement | Where | How to see it |
|---|---|---|
| JMS | `messaging` packages in `identity-service`, `game-catalog-service` and `engagement-service`; the `artemis` container | [Messaging](#messaging-jms); Postman folder 9; the broker console |
| Trace collection | `common-observability`; every service and the gateway report to Zipkin | [Tracing](#distributed-tracing); Postman folder 9 |
| Trace visualization with the stress test | Zipkin; `load-tests` | [Seeing the stress test in Zipkin](#seeing-the-stress-test-in-zipkin) |
| Deployment | `docker/deploy.sh`, `docker/docker-compose.cloud.yml`, `docker/nginx.conf` | [Deploying to a server](#deploying-to-a-server) |

### Where each Phase 2 requirement lives

| Requirement | Where | How to see it |
|---|---|---|
| Authentication | `identity-service`: `AuthController`, `AuthService`, `JwtService`; shared token verification in `common-security` | Postman folder 1; `POST /api/auth/login` |
| Authorization | Coarse role rules in `gateway` (`GatewaySecurityConfig`); fine rules and ownership checks in every service (`@PreAuthorize`) | Postman folders 2, 3 and 6; the "security" journey in the Gatling test |
| User registration | `identity-service`: `POST /api/auth/register` | Postman folder 1 |
| Password reminder | `identity-service`: `PasswordResetService`, `MailService`; emails land in Mailpit | Postman folder 5; open http://localhost:8025 |
| Bearer token across services | `engagement-service`: `GameCatalogClient` forwards the caller's token to `game-catalog-service` | Postman folder 4 (a player gets `404` and an administrator `201` for the same pending game) |
| Service discovery | `discovery-server` (Eureka); every route in `gateway/src/main/resources/application.yml` is `lb://<service-name>` | http://localhost:8761; Postman folder 7; scale a service and watch new instances appear |
| Scalability and resilience | `load-tests` (Gatling) and `docker/docker-compose.constrained.yml` | [Stress test](#stress-test-scalability-and-resilience) |
| Everything through a gateway | `gateway` is the only published port for the business services | `docker compose ps`: the catalog, engagement and identity services publish nothing |

## Architecture

```mermaid
flowchart LR
    client(["Browser / Postman / Gatling"]) -->|"Bearer token"| gw["gateway :8000<br/>verifies the token, routes, circuit breakers"]

    gw -->|"lb://identity-service"| id["identity-service"]
    gw -->|"lb://game-catalog-service"| cat["game-catalog-service"]
    gw -->|"lb://engagement-service"| eng["engagement-service"]
    eng -->|"same Bearer token, behind a circuit breaker"| cat

    id --- iddb[("identity-db")]
    cat --- catdb[("catalog-db")]
    eng --- engdb[("engagement-db")]

    subgraph platform ["Platform services"]
        cfg["configserver :8888<br/>dev / prod config"]
        eureka["discovery-server :8761<br/>Eureka"]
        mail["Mailpit :8025<br/>catches reset emails"]
        mq["ActiveMQ Artemis<br/>JMS broker, console :8161"]
        zk["Zipkin :9411<br/>collects and draws traces"]
    end

    id -->|"publishes UserDeleted"| mq
    cat -->|"publishes GameDeleted"| mq
    mq -->|"GameDeleted, UserDeleted"| eng
    mq -->|"UserDeleted"| cat
    gw -.->|"spans"| zk
    id -.-> zk
    cat -.-> zk
    eng -.-> zk

    gw -.-> eureka
    id -.-> eureka
    cat -.-> eureka
    eng -.-> eureka
    id -->|"password reminder"| mail
```

The gateway is the only door. In Docker the three business services publish no ports, so nothing can reach them without passing the gateway's token check. Each service still verifies the token itself, so a request that somehow got past the gateway would be refused anyway.

| Module | Port | Role |
|---|---|---|
| `gateway` | 8000 | Single entry point: JWT check, role rules, CORS, circuit breakers, retries, `lb://` routing through Eureka |
| `identity-service` | 8081 (internal in Docker) | Accounts, roles, account status, login (issues tokens), password reminder |
| `game-catalog-service` | 8082 (internal in Docker) | Creator-submitted games, genres, approval status |
| `engagement-service` | 8083 (internal in Docker) | Reactions, library entries, comments |
| `discovery-server` | 8761 | Eureka service registry and dashboard |
| `configserver` | 8888 | Centralized `dev` / `prod` configuration |
| `common-security` | n/a | Library: the JWT setup every servlet service shares |
| `common-observability` | n/a | Library: the tracing setup the gateway and services share |
| ActiveMQ Artemis | 61616 (internal), 8161 console | JMS broker |
| Zipkin | 9411 | Trace collector and viewer |
| `load-tests` | n/a | Gatling simulations |
| `frontend` | 5500 | Player-facing web app: catalog, account, library, comments and administration |
| Mailpit | 8025 | Dev/demo mail inbox (web UI and API) |

Each business service is its own Maven module with its own 3-layer stack (entity → repository → service → controller) and its own database. There are no shared tables across services.

## Canonical data model and bounded contexts

Each microservice owns one bounded context and one schema. There are no shared tables and no cross-service foreign keys. A service that needs to reference another context's data (a game's `creatorId`, a comment's `userId`) stores the plain numeric id. The one exception is a comment, which also keeps its author's `username` (taken from the token when it is written) so readers see a name; renaming an account does not rename old comments.

| Service | Entity | Key fields | Notes |
|---|---|---|---|
| `identity-service` | `User` | `id`, `username` (unique), `email` (unique, stored lower-case), `passwordHash`, `role` (`PLAYER`/`DEVELOPER`/`ADMIN`), `status` (`ACTIVE`/`SUSPENDED`), `createdAt`, `updatedAt` | Source of truth for accounts. Passwords are BCrypt-hashed and never returned by the API. |
| `identity-service` | `PasswordResetToken` | `id`, `userId`, `tokenHash` (SHA-256, unique), `expiresAt`, `createdAt` | The emailed token itself is never stored. Using it deletes it, so it works once. |
| `game-catalog-service` | `Game` | `id`, `title`, `description`, `genre`, `playableUrl`, `creatorId` (→ `User.id`, by value only), `approvalStatus` (`PENDING`/`APPROVED`/`REJECTED`), `createdAt`, `updatedAt` | Owns the submission and approval workflow. |
| `engagement-service` | `Reaction` | `id`, `userId`, `gameId`, `type` (`LIKE`/`DISLIKE`), `createdAt`, `updatedAt` | One reaction per `(userId, gameId)` (unique constraint). |
| `engagement-service` | `LibraryEntry` | `id`, `userId`, `gameId`, `addedAt` | A player's saved games; one entry per `(userId, gameId)`. |
| `engagement-service` | `Comment` | `id`, `userId`, `username`, `gameId`, `body`, `createdAt`, `updatedAt` | Free-text comments on a game. |

`engagement-service` bundles three entities because they share one concern, a player's engagement with a game.

## Security

### Authentication and registration

- `POST /api/auth/register` creates a **PLAYER**. A role in the request body is ignored; elevated roles are granted by an administrator.
- `POST /api/auth/login` takes a username *or* email plus the password and returns a signed JWT (HS256, 1 hour by default) and the user.
- A wrong password and an unknown user produce the identical `401` answer, and both take the same time (the unknown-user path still runs a BCrypt check), so usernames cannot be probed.
- A `SUSPENDED` account gets `403` at login.
- The token carries `sub` (user id), `username` and `roles`. Services read the user from the token, never from the request body.

### Authorization

| Who | May |
|---|---|
| Anyone | register, log in, request a password reset |
| Any logged-in user | read their own account (`/api/users/me`), edit or delete it; read approved games; react, comment and keep a library; edit/remove only their own reactions and comments |
| `DEVELOPER` | everything above, plus submit games and manage their own; see their own games in any state (`?mine=true`) |
| `ADMIN` | everything: list/create/delete users, change roles (verifying a creator = promoting a PLAYER to DEVELOPER), suspend accounts, approve or reject games, delete any comment (moderation) |

Details that matter: a game that is not `APPROVED` looks like it does not exist (`404`) to everyone except its creator and admins; editing an approved game sends it back to `PENDING`; the last administrator cannot be deleted, demoted or suspended; a creator and approval status can never be set from a request body.

Roles live in the token, so a promotion takes effect the next time the user logs in.

### Bearer token across services

1. The client sends `Authorization: Bearer <token>` to the gateway.
2. The gateway verifies signature, issuer and expiry before routing, and applies the coarse role rules.
3. The service verifies the token again and applies its own rules (`@PreAuthorize` and ownership checks).
4. When `engagement-service` needs to know whether a game exists and is visible to the caller, it calls `game-catalog-service` **with the caller's own token**. The catalog therefore applies its visibility rules to the same user: a player reacting to a pending game gets `404`, an administrator reacting to the same game gets `201`. The Postman collection demonstrates exactly this pair.

### Password reminder

`POST /api/auth/forgot-password` always answers `202` with the same message, whether or not the address has an account. If it does, a 32-byte random single-use token is stored as a SHA-256 hash (30 minutes) and a link goes out by email. A new request replaces any earlier link. `POST /api/auth/reset-password` sets the new password and burns every outstanding token for that user. The email is sent in the background so the response time does not give the address away either.

The link points at `${FRONTEND_URL}/pages/auth/reset-password.html?token=...`. In Docker, mail goes to Mailpit; open `http://localhost:8025` to read it. In the `dev` profile the link is also written to the identity-service log.

To deliver the email to real inboxes, set `MAIL_HOST`, `MAIL_PORT`, `MAIL_USERNAME`, `MAIL_PASSWORD`, `MAIL_SMTP_AUTH=true`, `MAIL_STARTTLS=true` and `MAIL_FROM` in `docker/.env` to your mail provider's SMTP details (the commented lines in `docker/.env.example`), then run `docker compose up -d` again. Mailpit then receives nothing, so the Postman password-reminder folder, which reads Mailpit, no longer applies.

### Secrets

Nothing secret is committed. `JWT_SECRET` and `BOOTSTRAP_ADMIN_PASSWORD` come from the environment (`docker/.env`, git-ignored; see `docker/.env.example`). Compose and the `prod` profile refuse to start without them. The `dev` profile has an obviously labeled throwaway secret and admin (`admin` / `Admin-dev-12345`) so a laptop run needs no setup. The Postgres passwords in `docker-compose.yml` are placeholders for the demo stack.

## Messaging (JMS)

Each service has its own database, so nothing but a message can tell `engagement-service` that a game or a user no longer exists. Without one, their comments, reactions and library entries would stay behind forever.

| Event (JMS topic) | Published by, when | Subscribers and what they do |
|---|---|---|
| `GameDeleted` (`ceg.game.deleted`) | `game-catalog-service`, a game is deleted | `engagement-service` removes the game's comments, reactions and library entries |
| `UserDeleted` (`ceg.user.deleted`) | `identity-service`, an account is deleted | `engagement-service` removes the user's comments, reactions and library entries. `game-catalog-service` rejects their games still waiting for review (approved games stay) |

- **Topics, so each interested service gets its own copy.** The subscriptions are *shared and durable*: the broker keeps a message while a service is down, and when a service runs several instances only one of them handles each message.
- **Published after the database commit, in the background.** A deletion that is rolled back sends nothing, and the HTTP request never waits for the broker. If the broker is unreachable the send is retried with growing pauses for about two minutes.
- **Safe to receive twice.** Removing rows that are already gone does nothing. A failing message is redelivered 5 seconds apart and, after 10 attempts, lands in the dead letter queue (`DLQ`).
- **Plain JSON on the wire** (`{"gameId": 12, "occurredAt": "..."}` plus a `_type` property), so the services share no classes. No personal data travels over the broker, only ids.

**Try it** (a good demo):

1. `docker compose stop engagement-service`
2. Delete a game that has comments (as an administrator).
3. In the broker console, open **Queues**: `engagement-service-game-deleted` holds 1 message and has no consumer.
4. `docker compose start engagement-service`. The count drops to 0, the comments are gone, and `docker compose logs engagement-service` shows `JMS received GameDeleted ... removed 1 comment(s)`.

## Distributed tracing

Every request gets a trace id at the gateway. The id travels with the request to the services, on to the `engagement-service` → `game-catalog-service` call, and through the broker to whoever consumes the message. Each step is reported to Zipkin as a timed span, and the same id appears in the log lines (`[service,traceId-spanId]`).

In Zipkin (http://localhost:9411):

- **Find a trace → Run query** lists recent requests. Open one to see which service spent how long.
- Delete a user, then open that trace: gateway → identity-service → publish → *both* subscribers, in one picture.
- **Dependencies → Run query** draws who calls whom, including the broker between publishers and consumers.
- Paste a trace id from a log line into **Search by trace ID**.

Health checks and service discovery heartbeats are deliberately left out of the traces. Every request is recorded (`TRACING_SAMPLING=1.0`); use `0.1` to record one in ten. Zipkin keeps traces in memory, so they are gone after it restarts.

## Deploying to a server

`docker/deploy.sh` runs the whole system on any Linux server with Docker: AWS EC2, an Azure VM, DigitalOcean and so on. Use a server with **8 GB of memory** and Ubuntu 22.04 or newer, and open only ports **22** (SSH), **80** and, for HTTPS, **443** (web) in the provider's firewall.

On the server:

```bash
curl -fsSL https://get.docker.com | sudo sh
sudo usermod -aG docker $USER && newgrp docker
git clone https://github.com/Quite-Skrimple/cool-engineering-games.git
cd cool-engineering-games
bash docker/deploy.sh https://<the server's DNS name>     # or  http://<public IP or DNS name>
```

With `https://` a free certificate is fetched and renewed automatically (a Caddy container in front of the web server). It needs a DNS name, not a bare IP address. If no certificate can be issued (for example because many customers of a cloud provider share one domain and its allowance is used up), the script says so and the same command with `http://` carries on without it.

### Creating the server with Azure for Students

1. Sign up at https://azure.microsoft.com/free/students with your school email. It needs no credit card and includes $100 of credit for 12 months (full-time students).
2. In the portal create a **Virtual machine**: image **Ubuntu Server 24.04 LTS**; a size with **2 vCPUs and 8 GiB**, such as `B2ms` or `B2s_v2`; authentication **SSH public key** with user name `azureuser` (download the key file when asked); inbound ports **SSH (22), HTTP (80) and HTTPS (443)**. Student subscriptions allow only some regions and sizes: if one is refused, pick another.
3. Open the new machine, and next to **DNS name** choose to configure a name. The server is then `<your-name>.<region>.cloudapp.azure.com`.
4. Connect from PowerShell, then run the commands above:

```powershell
icacls $HOME\Downloads\<key>.pem /inheritance:r /grant:r "$($env:USERNAME):R"
ssh -i $HOME\Downloads\<key>.pem azureuser@<your-name>.<region>.cloudapp.azure.com
```

5. **Stop** the machine in the portal when you are not using it (the containers start again with it), and delete its resource group when you are finished.

The script creates `docker/.env` with random secrets (read the administrator password with `grep BOOTSTRAP_ADMIN_PASSWORD docker/.env`), builds the services inside a Maven container (nothing else to install; the first run downloads the images and libraries and can take over ten minutes), starts everything and waits until the gateway answers. After a `git pull`, run it again to update.

What differs from a laptop (`docker-compose.cloud.yml`): one public web server serves both the website and `/api`; containers restart after a reboot; and every administration page listens only on the server itself. **Reach those through an SSH tunnel** from your own computer, then use the same `localhost` addresses as above:

```bash
ssh -L 8000:localhost:8000 -L 8025:localhost:8025 -L 8761:localhost:8761 -L 8888:localhost:8888 -L 8161:localhost:8161 -L 9411:localhost:9411 <user>@<server>
```

- **Postman:** keep the local environment with the tunnel open; set `gatewayUrl` to the public address, and `adminPassword` and `artemisPassword` to the values in the server's `docker/.env`.
- **Stress test:** run it from your computer with `-DbaseUrl=https://<server>` (or `http://`) and the server's admin password.
- **Stop:** `cd docker && docker compose -f docker-compose.yml -f docker-compose.cloud.yml down`. Delete the server when you are done so it stops costing money.
- **The website's API address** comes from the `API_URL` setting of the `frontend` container (`frontend/js/server.js`). It defaults to `http://localhost:8000`; the server setup leaves it empty, so the browser calls `/api` on the same address as the page.
- **Without HTTPS** (`http://` deployments) passwords travel unencrypted, so use throwaway ones.

## API reference (for the frontend)

Send `Authorization: Bearer <accessToken>` on everything except the four `/api/auth` calls. All calls go to the gateway, `http://localhost:8000`. CORS allows `http://localhost:*` by default (`CORS_ALLOWED_ORIGINS` to change it).

| Method and path | Who | Body | Success |
|---|---|---|---|
| `POST /api/auth/register` | public | `{username, email, password}` | `201` user |
| `POST /api/auth/login` | public | `{username, password}` | `200` `{accessToken, tokenType, expiresIn, user}` |
| `POST /api/auth/forgot-password` | public | `{email}` | `202` always |
| `POST /api/auth/reset-password` | public | `{token, newPassword}` | `200`, `400` if invalid/expired/used |
| `GET /api/users/me` | any | | `200` user |
| `GET /api/users` | ADMIN | | `200` list |
| `POST /api/users` | ADMIN | `{username, email, password, role}` | `201` |
| `GET/PUT/DELETE /api/users/{id}` | self or ADMIN | PUT: `{username, email}` | `200` / `204` |
| `PUT /api/users/{id}/role` | ADMIN | `{role}` | `200` |
| `PUT /api/users/{id}/status` | ADMIN | `{status}` | `200` |
| `GET /api/games?status=&mine=` | any | | `200` list (approved only, unless `mine=true` or ADMIN) |
| `GET /api/games/{id}` | any | | `200`, `404` if hidden |
| `POST /api/games` | DEVELOPER, ADMIN | `{title, description, genre, playableUrl}` (`playableUrl` must be `http(s)://`, or `/games/<name>.html` for a built-in game) | `201`, starts `PENDING` |
| `PUT /api/games/{id}` | creator or ADMIN | same | `200` |
| `PUT /api/games/{id}/approval` | ADMIN | `{status}` | `200` |
| `DELETE /api/games/{id}` | creator or ADMIN | | `204` |
| `POST /api/reactions` | any | `{gameId, type}` | `201`, `409` if already reacted |
| `GET /api/reactions?gameId=&page=&size=` | any | | `200` newest first, 50 per page (max 100) |
| `PUT /api/reactions/{id}` | owner | `{type}` | `200` |
| `DELETE /api/reactions/{id}` | owner or ADMIN | | `204` |
| `POST /api/library` | any | `{gameId}` | `201`, `409` if already saved |
| `GET /api/library` | any | | `200` the caller's own library |
| `DELETE /api/library/{gameId}` | any | | `204` |
| `POST /api/comments` | any | `{gameId, body}` | `201` comment, with the author's `username` |
| `GET /api/comments?gameId=&page=&size=` | any | | `200` newest first, 50 per page (max 100) |
| `PUT /api/comments/{id}` | author | `{body}` | `200` |
| `DELETE /api/comments/{id}` | author or ADMIN | | `204` |

Errors are JSON `{"status", "error", "message"}`, and `message` is written to be shown to the user (a `400` names the fields that were wrong). `503` means a dependency is down (the gateway's circuit breaker is open, or engagement cannot reach the catalog) and is safe to retry shortly.

## Requirements

- Java 25 (the poms target 25)
- Maven 3.9+ or 4
- Docker and Docker Compose, for the `prod` stack and the scaling experiments
- Node 18+, only if you want to run the Postman collection from the command line with Newman

## Running with Docker (`prod` profile: Postgres, everything wired through the gateway)

```bash
cp docker/.env.example docker/.env     # then edit: set JWT_SECRET and BOOTSTRAP_ADMIN_PASSWORD
mvn package                            # builds the jars the Dockerfiles copy in (add -DskipTests to skip the 95 tests)
cd docker
docker compose up --build
```

Services wait for their dependencies to report healthy, in this order: config server and Eureka, then the databases and the broker, then the services, then the gateway. When everything is up:

| What | URL |
|---|---|
| API (everything goes through here) | http://localhost:8000 |
| Eureka dashboard (registered instances) | http://localhost:8761 |
| Config server (try `/identity-service/prod`) | http://localhost:8888 |
| Mailpit inbox (password reset emails) | http://localhost:8025 |
| Zipkin (traces) | http://localhost:9411 |
| Broker console | http://localhost:8161 |

Data lives in named volumes and survives restarts; `docker compose down -v` wipes it. The compose project is named `cool-engineering-games`, so it will not collide with other compose stacks on your machine.

**Scale a service** (Eureka and the gateway's load balancer pick the new instances up on their own):

```bash
docker compose up -d --scale game-catalog-service=3 --scale engagement-service=3 --scale identity-service=2
```

## Running locally (`dev` profile: H2, no Docker for the services)

Start the broker and Zipkin first (without them the services still run, but log connection errors and record no traces):

```bash
docker run -d -p 61616:61616 -p 8161:8161 apache/activemq-artemis:2.43.0-alpine   # console login: artemis / artemis
docker run -d -p 9411:9411 openzipkin/zipkin:2
```

Then build once so the shared libraries are installed, and start each piece in its own terminal, in this order:

```bash
mvn install -DskipTests
mvn -pl discovery-server spring-boot:run
mvn -pl configserver spring-boot:run
mvn -pl identity-service spring-boot:run
mvn -pl game-catalog-service spring-boot:run
mvn -pl engagement-service spring-boot:run
mvn -pl gateway spring-boot:run
```

Each service has its own in-memory H2 database (console at `http://localhost:808{1,2,3}/h2-console`) and falls back to its local `application-dev.properties` if the config server is not running. The dev administrator is `admin` / `Admin-dev-12345`. For the password-reminder email, run Mailpit: `docker run -d -p 1025:1025 -p 8025:8025 ghcr.io/axllent/mailpit:v1.33.0`. Without it the reset link is still in the identity-service log.

## Profiles

- **`dev`** (default): H2 per service, H2 console on, verbose SQL, throwaway secret and admin.
- **`prod`**: Postgres per service, H2 console off, quiet logging, **no default secrets**. Selected with `SPRING_PROFILES_ACTIVE=prod` (set by `docker-compose.yml`).

The config server serves both profiles for every service, including the gateway.

## Database migrations

Schemas are managed by [Flyway](https://flywaydb.org), one history per service database, in both profiles. Scripts live in each service's `src/main/resources/db/migration/` and run at startup; Hibernate is set to `ddl-auto=validate`.

- To change a schema, add a new file such as `V3__something.sql`. Never edit an applied script. `identity-service` and `engagement-service` already have a `V2` (password reset and account status; paged-listing indexes), applied on top of existing data without touching it.
- `game-catalog-service` also runs `db/starter/`, which lists the built-in games. Tests leave it out unless they are about it.
- The same SQL runs on H2 (PostgreSQL mode) and Postgres, so stick to standard SQL.
- Enums are `varchar` with a `check` constraint. Add enum values with a migration that updates the constraint.
- H2 is pinned to 2.3.232: 2.4.240 has a bug that makes check constraints created by Flyway reject valid rows.

## Tests

```bash
mvn test
```

95 tests: the shared JWT code, every service's repositories (real Flyway migrations on H2), integration tests that run the real security filter chain with real signed tokens (roles, ownership, hidden games, the password-reminder cycle, the catalog client and its circuit breaker, the gateway's 401/403/CORS behavior), messaging tests that send and receive real JMS messages through an in-memory broker, and the trace filters.

## Postman

Import `postman/cool-engineering-games.postman_collection.json` and `postman/cool-engineering-games.postman_environment.json` (Import → File, select both), pick the **Cool Engineering Games - Local** environment, and set the `adminPassword` variable to the `BOOTSTRAP_ADMIN_PASSWORD` from `docker/.env` (`Admin-dev-12345` for a local dev run).

Run it while `admin` is the **only** administrator: folder 6 tries to delete the last administrator and expects to be refused, so with a second one it would delete `admin`.

The collection has **112 requests and 155 assertions**, in the order a demo would follow. API calls go through the gateway; folder 9 also reads Zipkin and the broker to prove what happened (`zipkinUrl`, `artemisUrl`, `artemisUser`, `artemisPassword` in the environment):

1. Authentication and registration
2. Authorization (roles)
3. Game catalog
4. Bearer token across services (engagement calls the catalog)
5. Password reminder (reads the email from Mailpit, so it needs Mailpit running)
6. Account status and admin guard rails
7. Platform: discovery, config, gateway
8. Cleanup (deletes everything the run created, so the collection can be re-run)
9. Phase 3: JMS messaging and tracing (runs on its own too: a deletion is cleaned up in the other service, one trace spans three services and another follows a message through the broker)

Run it top to bottom with the Collection Runner, or from the command line:

```bash
npx newman run postman/cool-engineering-games.postman_collection.json \
  -e postman/cool-engineering-games.postman_environment.json --env-var adminPassword=<your admin password>
```

It passes against the Docker `prod` stack (with or without the server settings of `docker-compose.cloud.yml`) and the local `dev` stack (there, set `artemisUser` and `artemisPassword` to `artemis`). On a stack that has only just started, the first requests can time out while the services warm up: run it again. To submit it as a shareable **Postman Workspace** link: create a workspace in Postman, import both files, then Workspace → Share → copy the link.

## Stress test: scalability and resilience

`load-tests` holds two Gatling simulations. Both seed real users and approved games through the gateway, drive real bearer-token traffic through the whole system, and delete everything they created.

A player journey is: list games → view a game → read comments → post a comment → react → read the library. The comment and reaction steps make `engagement-service` call `game-catalog-service` with the player's token, so one journey exercises the gateway, service discovery, token propagation between services and all three databases. A second "newcomer" journey registers, logs in and loads a profile, which is the expensive path because it hashes passwords.

`LoadSimulation` also runs two more journeys at the same time. In the "games removed" journey (one per second) a game is added, commented on and deleted, and the run fails if its comments have not been removed through JMS two seconds later. In the "security" journey a rejection is the expected result: a request with no token (401), a tampered token (401), a player listing users (403), a player submitting a game (403) and an administrator listing users (200). It asserts that more than 95% of requests succeed, fewer than 1% fail and the 95th percentile stays under 1,500 ms, so a regression in either speed or access rules fails the run. One run on one instance of each service, with every request traced: 15,408 requests in 1 minute 20 seconds, 0 failed, 95th percentile 66 ms, 99th 135 ms.

**Warm the system up first.** On a stack that has only just started, the Java services are still compiling and the first run can miss its thresholds. Run it once with `-Dhold=30`, then run the one you want to show.

```bash
# throughput under steady concurrency (closed model: a faster system completes more journeys)
mvn -pl load-tests gatling:test -Dgatling.simulationClass=edu.arizona.load.LoadSimulation \
    -DadminPassword=<admin password> -Dconcurrent=200 -Dramp=20 -Dhold=60 -DnewcomersPerSecond=3

# constant arrival rate while you stop and kill containers (open model: failures show up as errors, not as fewer requests)
mvn -pl load-tests gatling:test -Dgatling.simulationClass=edu.arizona.load.ResilienceSimulation \
    -DadminPassword=<admin password> -Drate=15 -Dhold=170
```

The HTML report is written to `load-tests/target/gatling/`.

### Seeing the stress test in Zipkin

1. Run the warm-up, then `docker compose restart zipkin` (from `docker/`) so only the real run is shown.
2. Run `LoadSimulation`.
3. In Zipkin, **Dependencies → Run query**: the gateway fans out to the three services, `engagement-service` calls `game-catalog-service`, and the broker sits between publishers and consumers.
4. **Find a trace**, add `serviceName=gateway`, run the query and sort by duration: the slowest requests are logins and registrations, and opening one shows the time is spent in `identity-service` (password hashing).
5. Add `spanName=ceg.game.deleted process` to see messages handled while the system is under load.


### Scalability

*(The scaling and resilience figures below were measured in Phase 2, before tracing and the broker were added.)*

On a laptop every container shares the same cores, so a single instance is never the bottleneck and adding instances mostly adds overhead. To make scaling measurable, `docker/docker-compose.constrained.yml` caps each service at a fraction of a CPU, like a small cloud instance:

```bash
SERVICE_CPUS=0.5 docker compose -f docker-compose.yml -f docker-compose.constrained.yml up -d --scale game-catalog-service=3 --scale engagement-service=3 --scale identity-service=2
```

Measured on one 16-core Windows laptop, 200 concurrent players for 60 seconds, each service capped at 0.5 CPU, single runs (expect run-to-run variation):

| | 1 instance each | 3 catalog + 3 engagement + 2 identity |
|---|---|---|
| Failed requests | **45.5%** | **4.9%** |
| Successful requests per second | 82 | **203** (about 2.5×) |
| Mean response time | 1,050 ms | 725 ms |
| p95 response time | 6.0 s | 3.8 s |

With 1 CPU per service the picture changes, and it is worth knowing why. One instance of each already served about 711 requests/second with 0 failures, and three instances served 769. The median response time still fell from 95 ms to 14 ms, but peak throughput stopped growing because the **single gateway and the shared laptop** became the limit. In a real deployment you would run several gateways behind a load balancer; here the gateway is deliberately a single instance.

### Resilience

Measured with the same setup, probing every second while services were killed:

| Event | What a user saw |
|---|---|
| One of three engagement instances crashed (`docker kill`) | **Before the fixes below:** about a third of writes failed for ~35 s. **After:** zero failed writes. |
| All engagement instances stopped | Instant `503` answers from the gateway's circuit breaker (no hanging requests); catalog and identity unaffected |
| They start again | Automatic recovery. The breaker closed 13 s after the instances finished booting (about 25 s under a 1-CPU cap), with nobody touching anything |
| One catalog instance crashed | No visible failures while it was down (engagement retries once on another instance) |
| Discovery server restarted | Every service re-registered itself within seconds |
| A just-started instance receiving full load immediately | A few seconds of errors while the JVM is still cold; a real deployment would add a warm-up or readiness delay |

### What the load test found and what changed

This is the part worth reading before changing anything near the gateway.

- **Spring Cloud's hidden bulkhead.** At 200 users, 70-80% of requests failed while the services were nearly idle. The cause was a bulkhead that Spring Cloud wraps around every circuit breaker by default, allowing only 25 concurrent calls per route. Excess calls were rejected, counted as failures, and the breaker opened on a healthy service. Disabled (`spring.cloud.circuitbreaker.bulkhead.resilience4j.enabled=false`) in the gateway and in engagement. The gateway now logs breaker state changes, and `GATEWAY_LOG_LEVEL=DEBUG` also logs why each call counted as a failure.
- **A crashed instance stayed in rotation for ~35 s.** Eureka evicted it in about 20 s, but the load balancer cached the instance list for 35 s. The cache is now 5 s, and writes are retried on another instance when the *connection itself* fails (`ConnectException`, `NoRouteToHostException`: Docker reports a killed container as "no route to host", which is why the first attempt at this fix did nothing). A refused connection never reached a service, so retrying a POST cannot apply it twice; a 5xx answer is **not** retried for writes.
- **Unbounded list endpoints.** `GET /api/comments?gameId=` returned every comment ever posted for a game, so response size and CPU grew with every comment. Both comment and reaction listings are now paged (newest first, 50 by default, 100 at most) with a supporting index added by a Flyway migration. In the 3-instance run (1 CPU per service) it raised throughput from 327 to 426 requests/second.
- **Eureka could not register engagement-service.** A `@LoadBalanced RestClient.Builder` bean replaced Spring's default builder, and Eureka's own HTTP client then tried to find the discovery server through Eureka. The load-balanced client is now built directly instead of exposed as a bean. Unit tests cannot see this because they disable Eureka; the Docker run found it.
- **Password hashing dominates the sign-up path.** Each registration and login costs a BCrypt check, so the newcomer journey, not the player journey, caused most of the slow tail. Scale `identity-service` on its own, and see the limitations below.

## Known limitations and next steps

- **Role changes and revocation.** Roles are read from the token, so a demotion or suspension takes effect at the user's next login (up to an hour). There are no refresh tokens or token revocation list.
- **No brute-force protection.** Nothing limits login or sign-up attempts, and password hashing is deliberately expensive, so this is also a denial-of-service lever. Rate limiting at the gateway (for example per IP) is the next step.
- **One shared HMAC secret** signs and verifies tokens. Asymmetric keys (the identity service signs, everyone else only holds the public key) would remove the need to distribute the secret.
- **The gateway is a single instance**, and the config server and Eureka are unsecured because they are only reachable on the internal network.
- **Password reset email** goes to the local test inbox unless a real mail server is configured (see [Password reminder](#password-reminder)).
- **The website** lists comments and likes only up to the first 100 per game, and developers cannot see why a submission was rejected (the platform records no reason).
- **Events can be lost** if the broker stays down for more than about two minutes, or the publishing service restarts while it is down. A transactional outbox (store the event with the deletion, send it later) would close that gap.
- **One broker, one Zipkin, traces in memory.** Enough for a demo; production would cluster the broker and give Zipkin a database.
- **HTTPS depends on a certificate being issued** for the server's name (see [Deploying to a server](#deploying-to-a-server)).

## Troubleshooting

- **`mvn` fails with `PKIX path building failed` / `unable to find valid certification path`:** your antivirus (for example Avast) is inspecting TLS and its certificate is trusted by Windows but not by your JDK's own truststore, which is why browsers and git still work. Import it into your JDK once:

  ```bash
  keytool -importcert -trustcacerts -noprompt -alias local-tls-proxy -file <exported-root-cert>.cer -keystore "<JAVA_HOME>/lib/security/cacerts" -storepass changeit
  ```

- **The gateway does not start, or the website says it cannot reach the game service:** something else is using port 8000. Stop it (`netstat -ano | findstr :8000` on Windows shows which process).
- **Services log `Cannot connect to server(s)` or the broker console rejects the password:** the broker keeps the login it was first created with. After changing `ARTEMIS_PASSWORD`, remove its volume: `docker compose down` then `docker volume rm cool-engineering-games_artemis-data`.
- **`docker compose` fails with `copy docker/.env.example to docker/.env`:** `JWT_SECRET` and `BOOTSTRAP_ADMIN_PASSWORD` are required on purpose.
- **A Docker image pull fails on a CDN request:** the Mailpit image is pulled from GitHub's registry (`ghcr.io`) for this reason; retry or check your network and antivirus.
- **Port already in use:** the stack publishes 5500, 8000, 8025, 8161, 8761, 8888 and 9411. Stop whatever holds them, or change the left-hand side of the `ports:` entries in `docker/docker-compose.yml`.
