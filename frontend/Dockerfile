FROM node:22-alpine AS builder

WORKDIR /app

ARG VITE_CDN_BASE_URL=/
ARG VITE_API_BASE_URL=/api
ENV VITE_CDN_BASE_URL=$VITE_CDN_BASE_URL
ENV VITE_API_BASE_URL=$VITE_API_BASE_URL

COPY package*.json ./
RUN npm ci

COPY . .
RUN npm run build

FROM nginx:alpine

COPY --from=builder /app/dist /usr/share/nginx/html
COPY nginx/default.conf /etc/nginx/conf.d/default.conf

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]
