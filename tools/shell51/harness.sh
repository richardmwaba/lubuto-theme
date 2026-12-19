#!/usr/bin/env bash
# Runs inside the container session. Installs a copy of extension/ and the
# test extension from /work/test, then runs the headless shell until the
# test extension calls global.context.terminate() or the timeout passes.
#
# Environment:
#   LT_MONITORS   Space-separated virtual monitor sizes. Default 1600x1000.
#   LT_X11        Set to 1 to start Xwayland.
#   LT_THEMES     A directory of installed themes to copy to the data dir.
#                 Default /work/themes, when it exists.

set -euo pipefail

seconds="${1:-45}"
ext="$XDG_DATA_HOME/gnome-shell/extensions"
rm -rf "$XDG_DATA_HOME" "$XDG_CONFIG_HOME"
mkdir -p "$ext" "$XDG_CONFIG_HOME/glib-2.0/settings"

cp -r /repo/extension "$ext/lubuto@richardmwaba.github.io"
glib-compile-schemas "$ext/lubuto@richardmwaba.github.io/schemas"
uuid="$(python3 -c 'import json, sys; print(json.load(open(sys.argv[1]))["uuid"])' /work/test/metadata.json)"
cp -r /work/test "$ext/$uuid"
themes="${LT_THEMES:-/work/themes}"
[[ -d "$themes" ]] && cp -r "$themes" "$XDG_DATA_HOME/themes"

# The test extension comes first so that it can change settings before
# Lubuto enables.
if [[ -f /work/test/keyfile ]]; then
  cp /work/test/keyfile "$XDG_CONFIG_HOME/glib-2.0/settings/keyfile"
else
  printf "[org/gnome/shell]\nenabled-extensions=['%s', 'lubuto@richardmwaba.github.io']\n" "$uuid" \
    > "$XDG_CONFIG_HOME/glib-2.0/settings/keyfile"
fi

args=(--force-animations --headless --wayland-display lubuto-test)
for size in ${LT_MONITORS:-1600x1000}; do
  args+=(--virtual-monitor "$size")
done
[[ "${LT_X11:-}" == 1 ]] || args+=(--no-x11)

ulimit -c 0
exec dbus-run-session -- timeout -k 5 "$seconds" gnome-shell "${args[@]}" > /work/log.txt 2>&1
