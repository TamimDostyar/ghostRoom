GhostRoom is an app used for cybersecurity engineers to attack and find vulnertabilities in their systems. This is an ethical and authrized software only used to make security better and safer.



To build on mac:
    - sh build.sh


To build on Kali:
    -sh build-linux.sh

You may need these steps to install Node on Kali:

        # Download and install nvm:
        curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.40.8/install.sh | bash

        # in lieu of restarting the shell
        \. "$HOME/.nvm/nvm.sh"

        # Download and install Node.js:
        nvm install 24

        # Verify the Node.js version:
        node -v # Should print "v24.21.0".

        # Download and install pnpm:
        corepack enable pnpm

        # Verify pnpm version:
        pnpm -v


Some Common Issues:
    Electron uninstall
        - pnpm approve-builds
        - pnpm install
        - rm -rf node_modules && pnpm install
    
    LibFuse:
        - sudo apt update
        - sudo apt install libfuse2t64
    Extract:
        ./GhostRoom.AppImage --appimage-extract
        ./squashfs-root/AppRun


Just to make it run with terminal:
    `mkdir -p ~/Applications ~/.local/bin && cp GhostRoom-1.0.0-arm64.AppImage ~/Applications/GhostRoom.AppImage && printf '#!/bin/sh\nAPPIMAGE_EXTRACT_AND_RUN=1 exec "$HOME/Applications/GhostRoom.AppImage" "$@"\n' > ~/.local/bin/ghostroom && chmod +x ~/.local/bin/ghostroom && (echo "$PATH" | grep -q "$HOME/.local/bin" || echo 'export PATH="$HOME/.local/bin:$PATH"' >> ~/.zshrc) && exec zsh`
Good luck and enjoy - stay safe and keep building safe apps with this system.