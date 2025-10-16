# syntax=docker/dockerfile:1

FROM node:22-bookworm AS base
WORKDIR /app
COPY package.json package-lock.json ./
COPY prisma ./prisma

FROM base AS deps
RUN npm ci

FROM deps AS build
COPY tsconfig.json ./
COPY index.ts ./
COPY src ./src
RUN npm run build

FROM node:22-bookworm-slim AS production
WORKDIR /app
ENV NODE_ENV=production
# Placeholder DATABASE_URL to satisfy Prisma generate step; override at runtime.
ENV DATABASE_URL="postgresql://placeholder:placeholder@localhost:5432/jobfinder"
RUN apt-get update && apt-get install -y openssl && rm -rf /var/lib/apt/lists/*
COPY package.json package-lock.json ./
COPY prisma ./prisma
RUN npm ci --omit=dev
RUN npx playwright install --with-deps chromium
COPY --from=build /app/dist ./dist
COPY frontend ./frontend
RUN npx prisma generate

EXPOSE 4000
CMD ["node", "dist/index.js"]
