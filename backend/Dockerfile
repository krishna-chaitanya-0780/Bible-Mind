# Backend Dockerfile - Build from source (Railway / Render ready)
FROM node:20-alpine

WORKDIR /app

# Copy manifests & Prisma schema first (postinstall runs prisma generate)
COPY package*.json ./
COPY prisma/ ./prisma/
COPY tsconfig.json ./
COPY src/ ./src/

# Install dependencies without double-running postinstall build
RUN npm install --no-audit --no-fund --ignore-scripts

# Copy Bible data & clean artwork assets (secrets/app_store excluded via .dockerignore)
COPY data/ ./data/
COPY public/clean_art/ ./public/clean_art/
COPY public/generated_images/ ./public/generated_images/

# Ensure dist is freshly built and prune dev dependencies
RUN npm run build && npm prune --production

EXPOSE 3001

CMD ["node", "dist/index.js"]
