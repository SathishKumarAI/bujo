# bujo — containerised self-host. Multi-stage: build the Vite SPA, serve via nginx.
# Build:  docker build -t bujo .
# Run:    docker run -p 127.0.0.1:8080:8080 bujo   →   http://localhost:8080
# DOCK-3: pinned by digest, so an upstream re-tag cannot change the image
# without a commit. To update: docker pull <tag>, then copy its RepoDigests.
FROM node:24-alpine@sha256:deb5d6677935319519001805859a80efb24b45a7e9e291f574809f3b938eba6f AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
# Optional sync backend (build-time, inlined). Leave empty for device-only.
ARG VITE_SUPABASE_URL=""
ARG VITE_SUPABASE_ANON_KEY=""
# "1" shows an email and password sign-in (the self-host auth service) in place of Google.
ARG VITE_AUTH_PASSWORD=""
ENV VITE_SUPABASE_URL=$VITE_SUPABASE_URL
ENV VITE_SUPABASE_ANON_KEY=$VITE_SUPABASE_ANON_KEY
ENV VITE_AUTH_PASSWORD=$VITE_AUTH_PASSWORD
RUN npm run build

# DOCK-2: nginx-unprivileged runs as uid 101 on port 8080, so the container
# needs no root and no capabilities (compose also drops them all).
FROM nginxinc/nginx-unprivileged:1.30-alpine@sha256:f5116ed4606f3eb015dd4a8e28cb9b351476dc0ad4bc6e9f93b19cec130cdf03
COPY --from=build /app/dist /usr/share/nginx/html
# WEB-1: the entrypoint fills ${BUJO_API_ORIGIN} into the CSP's connect-src
# at start-up. It writes to /tmp, the one writable path under read_only.
ENV BUJO_API_ORIGIN=https://127.0.0.1:8443
ENV NGINX_ENVSUBST_OUTPUT_DIR=/tmp
COPY docker/security-headers.conf.template /etc/nginx/templates/security-headers.inc.template
COPY docker/nginx.conf /etc/nginx/conf.d/default.conf
EXPOSE 8080
# 127.0.0.1, not localhost: busybox resolves localhost to ::1 and nginx listens on IPv4 only
HEALTHCHECK --interval=30s --timeout=3s CMD wget -qO- http://127.0.0.1:8080/ >/dev/null 2>&1 || exit 1
