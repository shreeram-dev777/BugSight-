# syntax=docker/dockerfile:1

# Stage 1: Build the production Vite + React bundle
FROM node:22-alpine AS builder
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY . .

RUN npm run build

# Stage 2: Serve static assets cleanly as non-root via unprivileged nginx on Cloud Run port 8080
FROM nginxinc/nginx-unprivileged:1.27-alpine AS runtime
ENV PORT=8080

COPY nginx.conf /etc/nginx/templates/default.conf.template
COPY --from=builder /app/dist /usr/share/nginx/html

EXPOSE 8080
CMD ["nginx", "-g", "daemon off;"]
