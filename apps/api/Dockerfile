FROM node:20-alpine
RUN corepack enable
WORKDIR /app
COPY package.json pnpm-workspace.yaml ./
COPY apps/api/package.json apps/api/package.json
COPY apps/web/package.json apps/web/package.json
RUN pnpm install --no-frozen-lockfile
COPY . .
WORKDIR /app/apps/api
RUN pnpm prisma:generate && pnpm build
EXPOSE 4000
CMD ["pnpm", "start"]
