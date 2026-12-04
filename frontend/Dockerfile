# Build stage
FROM node:20-alpine AS build

WORKDIR /app

ARG VITE_BACKEND_URL=""
ARG VITE_ENABLE_DEMO_LOGIN="false"
ARG VITE_DETECTOR_RUNNER="backend"
ARG VITE_CONFIDENCE_THRESHOLD="0.25"
ENV VITE_BACKEND_URL=$VITE_BACKEND_URL \
    VITE_ENABLE_DEMO_LOGIN=$VITE_ENABLE_DEMO_LOGIN \
    VITE_DETECTOR_RUNNER=$VITE_DETECTOR_RUNNER \
    VITE_CONFIDENCE_THRESHOLD=$VITE_CONFIDENCE_THRESHOLD

COPY package.json package-lock.json* ./
RUN npm ci

COPY . ./
RUN npm run build

# Production serve stage
FROM nginx:alpine

ENV PORT=80 \
    BACKEND_PROXY_URL=""

RUN mkdir -p /etc/nginx/snippets

COPY --from=build /app/dist /usr/share/nginx/html
COPY nginx.conf /etc/nginx/templates/default.conf.template
COPY api-proxy.conf.template /etc/nginx/api-proxy.conf.template

EXPOSE 80

CMD ["sh", "-c", "if [ -n \"$BACKEND_PROXY_URL\" ]; then sed \"s|__BACKEND_PROXY_URL__|$BACKEND_PROXY_URL|g\" /etc/nginx/api-proxy.conf.template > /etc/nginx/snippets/api-proxy.inc; else rm -f /etc/nginx/snippets/api-proxy.inc; fi && exec nginx -g 'daemon off;'"]

