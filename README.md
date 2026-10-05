# GhostRoom

![GhostRoom icon](asset/icon.jpg)
![GhostRoom interface](asset/image.png)

GhostRoom is a private, local-first desktop workspace that combines an AI assistant with
integrated terminal sessions. It is built with Electron, TypeScript, and Ollama, so prompts
and terminal activity can stay on your machine when your Ollama setup is local.

> **Safety:** GhostRoom can run commands in your terminal. Review generated commands before
> running them, and do not use it with untrusted prompts or repositories without checking
> what will be executed.

## Requirements

- macOS or Linux
- Node.js 24 or newer
- pnpm 10 or newer
- Ollama, if you want to use the Ghost assistant

The repository pins its package manager in `package.json`. If Corepack is available, enable
pnpm with:

```sh
corepack enable pnpm
```

## Getting started

Clone the repository, install dependencies, and start the development build:

```sh
git clone https://github.com/TamimDostyar/GhostRoom.git
cd GhostRoom
pnpm install
pnpm dev
```

To create a production renderer/main-process build without packaging it:

```sh
pnpm build
```

## Ollama

GhostRoom checks for Ollama and the configured model when it starts. Install Ollama from
[ollama.com](https://ollama.com/download), then make sure the Ollama service is running
before using the assistant.

The model currently configured by the application is `gemma4:31b-cloud`. If you change the
model, update [`src/core/configuration/config.ts`](src/core/configuration/config.ts).

## Packaging

### macOS

The macOS packaging script creates a `.dmg` in `release/`:

```sh
./build.sh
```

The script uses `sips` and `iconutil`, which are included with macOS. The output architecture
matches the machine running the build.

### Linux

Install ImageMagick and FUSE support first:

```sh
sudo apt update
sudo apt install imagemagick libfuse2t64
```

Then build the AppImage:

```sh
./build-linux.sh
```

The resulting `.AppImage` is written to `release/`. Make it executable before launching it:

```sh
chmod +x release/*.AppImage
./release/*.AppImage
```

On distributions that provide the older FUSE package, use `libfuse2` instead of
`libfuse2t64`.

## Linux command-line launcher

To make the AppImage available as `ghostroom` from your shell, replace the path below with
the AppImage you built:

```sh
APPIMAGE="$PWD/release/GhostRoom-1.0.0-x86_64.AppImage"
mkdir -p "$HOME/Applications" "$HOME/.local/bin"
cp "$APPIMAGE" "$HOME/Applications/GhostRoom.AppImage"
cat > "$HOME/.local/bin/ghostroom" <<'EOF'
#!/bin/sh
APPIMAGE_EXTRACT_AND_RUN=1 exec "$HOME/Applications/GhostRoom.AppImage" "$@"
EOF
chmod +x "$HOME/.local/bin/ghostroom"
```

If `$HOME/.local/bin` is not already on your `PATH`, add it to your shell profile and open a
new terminal:

```sh
export PATH="$HOME/.local/bin:$PATH"
```

## Troubleshooting

### Dependency build approval

If pnpm reports that native dependencies need approval, approve the required builds and
reinstall:

```sh
pnpm approve-builds
pnpm install
```

For a clean dependency installation:

```sh
rm -rf node_modules
pnpm install
```

### Extract an AppImage manually

If your system cannot run AppImages because of FUSE, extract it and launch the unpacked
application:

```sh
./release/*.AppImage --appimage-extract
./squashfs-root/AppRun
```

## Project scripts

| Command | Description |
| --- | --- |
| `pnpm dev` | Start the Electron development app |
| `pnpm build` | Build the application |
| `pnpm package` | Package a macOS build (an alias for `./build.sh`) |
| `./build.sh` | Build a macOS DMG |
| `./build-linux.sh` | Build a Linux AppImage |

## License

This project is currently published under the ISC license. See
[`package.json`](package.json) for the project metadata.
