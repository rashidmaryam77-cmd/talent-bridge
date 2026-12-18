FROM node:22-bookworm-slim

WORKDIR /app

RUN apt-get update && apt-get install -y openssl ca-certificates \
    && rm -rf /var/lib/apt/lists/*

# Build frontend
COPY package.json package-lock.json ./
RUN npm ci --include=dev

COPY . .

ARG VITE_GOOGLE_CLIENT_ID
ENV VITE_GOOGLE_CLIENT_ID=${VITE_GOOGLE_CLIENT_ID}
ENV VITE_API_BASE_URL=/api

RUN npm run build

WORKDIR /app/server

RUN npm ci --include=dev
RUN npx prisma generate
RUN npm run build

ENV NODE_ENV=production

EXPOSE 8080

CMD ["sh", "-c", "npx prisma db push --skip-generate && node dist/scripts/seedProfessionalFields.js && node dist/scripts/seedAdmin.js && exec node dist/server.js"]