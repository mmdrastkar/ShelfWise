FROM node:24-bookworm-slim AS ui
WORKDIR /ui
RUN npm install -g pnpm@11.25.0
COPY frontend/package.json frontend/pnpm-lock.yaml frontend/pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile
COPY frontend/ .
RUN pnpm build

FROM rust:1.100-bookworm AS api
WORKDIR /src
COPY Cargo.toml Cargo.lock ./
COPY src ./src
COPY migrations ./migrations
COPY database ./database
COPY docs/openapi.json ./docs/openapi.json
RUN cargo build --release --locked

FROM debian:bookworm-slim
WORKDIR /app
COPY --from=api /src/target/release/shelfwise .
COPY --from=ui /ui/dist ./frontend/dist
USER 10001
EXPOSE 5088
ENTRYPOINT ["./shelfwise"]
