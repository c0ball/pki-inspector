# syntax=docker/dockerfile:1
# SPDX-License-Identifier: Apache-2.0
#
# Multi-stage build: Node builds the static files, an unprivileged nginx serves
# them with the security headers generated during the build. Base images are
# pinned by digest; Dependabot proposes updates.

# --- Stage 1: build ---------------------------------------------------------
FROM node:26.14.0-alpine@sha256:454d0b047f8c94058fee4e5c4c05c6ff84eb61989321c334cbb6f343f295a9eb AS build

# Node 26 no longer ships Corepack, so pnpm is installed explicitly.
ARG PNPM_VERSION=12.26.0
RUN npm install --global "pnpm@${PNPM_VERSION}"

WORKDIR /src

# Dependencies first, so this layer is reused when only sources change.
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY packages/core/package.json packages/core/
COPY apps/web/package.json apps/web/
COPY tools/corpus-gen/package.json tools/corpus-gen/
RUN pnpm install --frozen-lockfile --filter "@pki-inspector/web..."

COPY tsconfig.base.json ./
COPY packages/core packages/core
COPY apps/web apps/web

# Short commit hash for the About dialog; CI passes the real one.
ARG APP_COMMIT=unknown
ENV APP_COMMIT=${APP_COMMIT}
RUN pnpm --filter @pki-inspector/web build

# --- Stage 2: serve ---------------------------------------------------------
FROM nginxinc/nginx-unprivileged:1.30.6-alpine@sha256:f5116ed4606f3eb015dd4a8e28cb9b351476dc0ad4bc6e9f93b19cec130cdf03

COPY deploy/nginx/default.conf /etc/nginx/conf.d/default.conf
COPY --from=build /src/apps/web/dist/nginx/security-headers.conf /etc/nginx/security-headers.conf
COPY --from=build /src/apps/web/dist/site/ /usr/share/nginx/html/

EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD wget --quiet --spider http://127.0.0.1:8080/ || exit 1

LABEL org.opencontainers.image.title="PKI Inspector" \
      org.opencontainers.image.description="Client-side web app to inspect, visualize and debug X.509 certificates, CSRs, chains and keys." \
      org.opencontainers.image.source="https://github.com/c0ball/pki-inspector" \
      org.opencontainers.image.licenses="Apache-2.0"
