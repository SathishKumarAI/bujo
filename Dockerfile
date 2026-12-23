# bujo — containerised self-host. Multi-stage: build the Vite SPA, serve via nginx.
# Build:  docker build -t bujo .
# Run:    docker run -p 127.0.0.1:8080:8080 bujo   →   http://localhost:8080
FROM node:24-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
# Optional sync backend (build-time, inlined). Leave empty for device-only.
ARG VITE_SUPABASE_URL=""
ARG VITE_SUPABASE_ANON_KEY=""
ENV VITE_SUPABASE_URL=$VITE_SUPABASE_URL
ENV VITE_SUPABASE_ANON_KEY=$VITE_SUPABASE_ANON_KEY
RUN npm run build

# DOCK-2: nginx-unprivileged runs as uid 101 on port 8080, so the container
# needs no root and no capabilities (compose also drops them all).
FROM nginxinc/nginx-unprivileged:1.30-alpine
COPY --from=build /app/dist /usr/share/nginx/html
COPY docker/security-headers.conf /etc/nginx/security-headers.conf
COPY docker/nginx.conf /etc/nginx/conf.d/default.conf
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=3s CMD wget -qO- http://localhost:8080/ >/dev/null 2>&1 || exit 1
