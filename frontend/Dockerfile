# Frontend container: Next.js production server on port 3000

# ---- Stage 1: install libraries and build ----
FROM node:24-alpine AS build
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

COPY . .

# The browser calls the backend at this address. NEXT_PUBLIC_ values are
# baked into the JavaScript at build time, so it is a build argument.
# Empty = the same address as the website (single URL): /api/... is forwarded to
# BACKEND_INTERNAL_URL by next.config.mjs.
ARG NEXT_PUBLIC_API_BASE_URL=
ARG NEXT_PUBLIC_APP_ENV=
ARG BACKEND_INTERNAL_URL=http://localhost:5000
ENV NEXT_PUBLIC_API_BASE_URL=$NEXT_PUBLIC_API_BASE_URL \
    NEXT_PUBLIC_APP_ENV=$NEXT_PUBLIC_APP_ENV \
    BACKEND_INTERNAL_URL=$BACKEND_INTERNAL_URL \
    NEXT_TELEMETRY_DISABLED=1
RUN npm run build

# ---- Stage 2: run (only what's needed, no source code) ----
FROM node:24-alpine
WORKDIR /app
ARG BACKEND_INTERNAL_URL=http://localhost:5000
ENV NODE_ENV=production \
    BACKEND_INTERNAL_URL=$BACKEND_INTERNAL_URL \
    NEXT_TELEMETRY_DISABLED=1

COPY --from=build /app/package.json /app/next.config.mjs ./
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/.next ./.next

USER node
EXPOSE 3000
CMD ["npm", "start"]
