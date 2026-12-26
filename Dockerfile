FROM node:24-bookworm-slim AS build
WORKDIR /app
COPY frontend/student-app/package*.json frontend/student-app/
COPY frontend/admin-dashboard/package*.json frontend/admin-dashboard/
RUN npm ci --prefix frontend/student-app && npm ci --prefix frontend/admin-dashboard
COPY frontend/ frontend/
COPY package.json ./
RUN npm run lint && npm run build

FROM node:24-bookworm-slim
WORKDIR /app
COPY backend/package*.json backend/
RUN npm ci --prefix backend --omit=dev && mkdir /data && chown node:node /data
COPY backend/*.js backend/
COPY --from=build /app/frontend/student-app/dist frontend/student-app/dist
COPY --from=build /app/frontend/admin-dashboard/dist frontend/admin-dashboard/dist
ENV NODE_ENV=production HOST=0.0.0.0 PORT=3000 DB_PATH=/data/srgec.sqlite
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 CMD ["node","-e","fetch('http://127.0.0.1:'+process.env.PORT+'/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"]
CMD ["node","backend/server.js"]
