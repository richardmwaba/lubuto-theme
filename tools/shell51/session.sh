#!/usr/bin/env bash
# Runs inside the container. Sets up what the shell expects from a login
# session, then runs the command.

set -euo pipefail

export HOME=/work/home
export XDG_RUNTIME_DIR=/run/lt
export XDG_DATA_HOME=/work/xdg
export XDG_CONFIG_HOME=/work/cfg
export GSETTINGS_BACKEND=keyfile
mkdir -p "$HOME" "$XDG_RUNTIME_DIR" "$XDG_DATA_HOME" "$XDG_CONFIG_HOME" /run/dbus
chmod 700 "$XDG_RUNTIME_DIR"

# The shell creates its logind proxy synchronously at startup and aborts
# without a system bus that answers for org.freedesktop.login1.
dbus-daemon --system --fork --nopidfile
python3 -m dbusmock --system --template logind > /work/logind-mock.txt 2>&1 &
for _ in $(seq 50); do
  busctl --system status org.freedesktop.login1 > /dev/null 2>&1 && break
  sleep 0.1
done

exec "$@"
