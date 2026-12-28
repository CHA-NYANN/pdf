# Server kompres mendalam LUNPIA: Node + Ghostscript. Tanpa dependensi npm.
FROM node:22-slim
RUN apt-get update && apt-get install -y --no-install-recommends ghostscript && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY package.json server.mjs gs.mjs ./
ENV PORT=8080
EXPOSE 8080
USER node
CMD ["node", "server.mjs"]
