# syntax=docker/dockerfile:1

ARG PNPM_VERSION=10.33.0

FROM node:24-bookworm-slim AS node

FROM kalilinux/kali-rolling AS base

RUN apt-get update \
    && apt-get install -y --no-install-recommends \
        ca-certificates g++ make python3 \
    && rm -rf /var/lib/apt/lists/*

# Node 24 from the official image (Kali's apt nodejs lags behind)
COPY --from=node /usr/local/bin/node /usr/local/bin/node
COPY --from=node /usr/local/lib/node_modules /usr/local/lib/node_modules
RUN ln -s ../lib/node_modules/npm/bin/npm-cli.js /usr/local/bin/npm \
    && ln -s ../lib/node_modules/npm/bin/npx-cli.js /usr/local/bin/npx

WORKDIR /usr/src/app

ARG PNPM_VERSION
RUN --mount=type=cache,target=/root/.npm \
    npm install -g pnpm@${PNPM_VERSION}

FROM base AS build

RUN --mount=type=bind,source=package.json,target=package.json \
    --mount=type=bind,source=pnpm-lock.yaml,target=pnpm-lock.yaml \
    --mount=type=cache,target=/root/.local/share/pnpm/store \
    pnpm install --frozen-lockfile

# Download the Electron binary now, not on every container start
RUN node node_modules/electron/install.js

COPY . .
# Rebuild node-pty against Electron's Node ABI
RUN pnpm exec electron-builder install-app-deps
RUN pnpm run build

FROM base AS final

# Libraries Electron/Chromium need, plus a normal shell environment for the terminal pane
RUN apt-get update && apt-get install -y --no-install-recommends \
        libnss3 libnspr4 libgbm1 libdrm2 libxkbcommon0 libxshmfence1 \
        libgtk-3-0t64 libatk1.0-0t64 libatk-bridge2.0-0t64 libcups2t64 libasound2t64 \
        libxcomposite1 libxdamage1 libxrandr2 libxss1 libpango-1.0-0 libcairo2 \
        fonts-liberation \
        zsh curl git less procps zstd sudo \
    && rm -rf /var/lib/apt/lists/*

# Ollama runs inside the container; without systemd the installer only drops the binary
RUN curl -fsSL https://ollama.com/install.sh | sh

# sudo without a password, so packages can be installed from the terminal pane
RUN useradd --create-home --shell /bin/zsh ghostroom \
    && echo 'ghostroom ALL=(ALL) NOPASSWD:ALL' > /etc/sudoers.d/ghostroom \
    && chmod 440 /etc/sudoers.d/ghostroom \
    && touch /home/ghostroom/.zshrc /home/ghostroom/.hushlogin \
    && chown ghostroom:ghostroom /home/ghostroom/.zshrc /home/ghostroom/.hushlogin

ENV NODE_ENV=production \
    SHELL=/bin/zsh \
    OLLAMA_HOST=127.0.0.1:11434

COPY --chown=ghostroom:ghostroom --from=build /usr/src/app/package.json ./package.json
COPY --chown=ghostroom:ghostroom --from=build /usr/src/app/node_modules ./node_modules
COPY --chown=ghostroom:ghostroom --from=build /usr/src/app/out ./out
COPY --chown=ghostroom:ghostroom --from=build /usr/src/app/src/skills ./src/skills

# Startup: local Ollama server -> Electron (drawn on the Mac through XQuartz).
# Kept last so editing it does not re-copy node_modules.
COPY --chmod=755 <<'EOF' /usr/local/bin/start-ghostroom
#!/bin/bash
set -e

if [ -z "$DISPLAY" ]; then
    echo "DISPLAY is not set; start the container with ./run-docker.sh" >&2
    exit 1
fi

# XQuartz cookie from run-docker.sh, so the window is allowed on the Mac's screen
if [ -n "$XAUTH_DATA" ]; then
    echo "$XAUTH_DATA" | base64 -d > "$HOME/.Xauthority"
fi

ollama serve >/tmp/ollama.log 2>&1 &
for i in $(seq 1 100); do
    curl -fs http://127.0.0.1:11434/api/tags >/dev/null && break
    sleep 0.1
done

cd "$HOME"
exec /usr/src/app/node_modules/.bin/electron /usr/src/app/out/main/main.js --no-sandbox --disable-gpu
EOF

USER ghostroom

CMD ["start-ghostroom"]
