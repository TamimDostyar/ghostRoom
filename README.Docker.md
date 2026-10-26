# Running GhostRoom in Docker

GhostRoom runs entirely inside a container: the terminal, the Ghost assistant and its own
Ollama server. Its window opens on your Mac as a normal desktop window through XQuartz.

## One-time setup

`run-docker.sh` installs XQuartz with Homebrew if it is missing. Log out and back in once
after the first install.

## Run

```sh
./run-docker.sh
```

The first build takes a while. When it finishes, the GhostRoom window opens. Closing the
window stops the container.

### First run: set up a model

The container has its own Ollama, separate from the one on your Mac. In GhostRoom's
terminal pane, run one of these:

```sh
ollama signin              # for the default cloud model, gemma4:31b-cloud
ollama pull granite4:3b    # or a small local model
```

Your login and models are saved in the `ghostroom-home` Docker volume, so you only do this
once. To start over: `docker compose down -v`.

## Isolation

- No folders from your Mac are mounted. The terminal sees only the container's filesystem,
  and you are logged in as the user `ghostroom`.
- `ghostroom` can use `sudo` without a password, e.g. `sudo apt update && sudo apt install nmap`.
  Root is confined to the container, but packages installed this way are lost when the
  container is recreated (only `/home/ghostroom` is kept). Add packages you always want to
  the `apt-get install` list in the Dockerfile.
- No ports are published, and Ollama listens only inside the container.
- The container's only connection to the Mac is XQuartz's display port. Through it, the
  container can draw windows and can see other XQuartz windows, but not native Mac apps or
  your files. `run-docker.sh` gives the container XQuartz's secret cookie instead of opening
  access by address, so other machines and processes still can't connect.
- The container still has outbound internet, which cloud models and `ollama pull` need. That
  also means it can reach services on your Mac through `host.docker.internal`, so don't run
  services you want to keep private on your Mac without a password.
