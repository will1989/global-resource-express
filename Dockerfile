# syntax=docker/dockerfile:1
#
# 全球资源速递 · 完整在线环境
#
# 一个镜像同时装齐：
#   - Node 22（跑 server.js，提供 API + 静态站点）
#   - Python 3.12+（跑内置 last30days 引擎，零第三方依赖）
#   - vendor/last30days（MIT 许可的完整技能副本）
#
# 为什么用多阶段：node 官方镜像没有 3.12，Debian bookworm 的 python 也只有 3.11；
# 反过来把 Node 二进制搬进 python:3.12-slim 最省事，且两者同为 Debian/glibc。
# 补 libstdc++6 是因为 node 二进制动态链接了它。

FROM node:22-bookworm-slim AS node-src

FROM python:3.12-slim

COPY --from=node-src /usr/local/bin/node                 /usr/local/bin/node
COPY --from=node-src /usr/local/lib/node_modules/npm    /usr/local/lib/node_modules/npm

RUN ln -sf /usr/local/lib/node_modules/npm/bin/npm-cli.js /usr/local/bin/npm \
 && ln -sf /usr/local/lib/node_modules/npm/bin/npx-cli.js /usr/local/bin/npx \
 && apt-get update \
 && apt-get install -y --no-install-recommends libstdc++6 curl ca-certificates \
 && rm -rf /var/lib/apt/lists/* \
 && node --version \
 && python --version

WORKDIR /app

COPY package.json server.js index.html README.md LICENSE ./
COPY .env.example ./.env.example
COPY lib     ./lib
COPY assets  ./assets
COPY data    ./data
COPY tools   ./tools
COPY vendor  ./vendor

# 不设 LAST30DAYS_ROOT / LAST30DAYS_ENGINE：
# 让 lib/config.js 自动发现 /app/vendor/last30days（已在本机与 CI 验证）。
# 其余变量是给引擎的干净环境：跳过首次向导、不读浏览器 cookie、不查 X。
ENV NODE_ENV=production \
    PORT=3000 \
    HOST=0.0.0.0 \
    PYTHONUNBUFFERED=1 \
    PYTHONDONTWRITEBYTECODE=1 \
    SETUP_COMPLETE=true \
    BROWSER_CONSENT=false \
    FROM_BROWSER=off \
    SAVE_DIR=/tmp/gre-last30days

RUN mkdir -p /app/data /tmp/gre-last30days \
 && node -e "const p=require('./package.json'); console.log('global-resource-express v'+p.version)"

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD node -e "require('http').get('http://127.0.0.1:'+(process.env.PORT||3000)+'/api/state',r=>process.exit(r.statusCode===200?0:1)).on('error',()=>process.exit(1))"

CMD ["node", "server.js"]
