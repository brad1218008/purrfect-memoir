FROM node:22-slim

RUN apt-get update && apt-get install -y --no-install-recommends libheif-examples && rm -rf /var/lib/apt/lists/*

WORKDIR /app
COPY package.json ./
COPY server ./server
COPY public ./public

ENV NODE_ENV=production
ENV PORT=3210
ENV DATA_DIR=/app/data

VOLUME ["/app/data"]
EXPOSE 3210

CMD ["node", "--no-warnings", "server/index.mjs"]
