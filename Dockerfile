FROM node:20-alpine AS build
WORKDIR /app

COPY client/package*.json ./client/
RUN npm --prefix client ci

COPY client ./client
RUN npm --prefix client run build

FROM node:20-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=3101

COPY server/package*.json ./server/
RUN npm --prefix server ci

COPY server ./server
COPY --from=build /app/client/dist ./client/dist

EXPOSE 3101
CMD ["npm", "--prefix", "server", "run", "start"]
