#!/usr/bin/env bash
# GNOME Shell 51 test bed: a Fedora 45 container that runs the headless
# shell with the repository's extension, for machines still on GNOME 50.
#
# Usage:
#   shell51.sh build                      Build the container image.
#   shell51.sh extract                    Write the 51 shell JavaScript and GIR files to build/shell51/ref.
#   shell51.sh test <dir> [seconds]       Run the headless shell with extension/ and the test extension in <dir>.
#   shell51.sh run <command> [args...]    Run a command in the container session.
#
# The repository is mounted read-only at /repo and build/shell51 at /work.
# Themes installed to build/shell51/themes (install.sh -d) are available to
# the shell. LT_MONITORS, LT_X11 and LT_THEMES pass through to the harness.
# `test` writes the shell's output to build/shell51/log.txt and prints the
# lines the test extension logs with a LT prefix.

set -euo pipefail

REPO_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
IMAGE=lubuto-shell51
WORK="$REPO_DIR/build/shell51"

in_container() {
  mkdir -p "$WORK"
  # Glycin decodes every image in a bubblewrap sandbox, which SELinux denies
  # inside a labelled container. Without it the shell has no wallpaper, no
  # icons and no screenshots.
  podman run --rm --security-opt label=disable -e LT_MONITORS -e LT_X11 -e LT_THEMES \
    -v "$REPO_DIR:/repo:ro" -v "$WORK:/work" "$IMAGE" /repo/tools/shell51/session.sh "$@"
}

case "${1:-}" in
  build)
    podman build -t "$IMAGE" "$REPO_DIR/tools/shell51"
    ;;
  extract)
    in_container /repo/tools/shell51/extract.sh
    ;;
  test)
    dir="$(cd "${2:?test extension directory}" && pwd)"
    mkdir -p "$WORK"
    rm -rf "$WORK/test" && cp -r "$dir" "$WORK/test"
    in_container /repo/tools/shell51/harness.sh "${3:-45}" || true
    grep -E 'LT |JS ERROR|CRITICAL|WARNING' "$WORK/log.txt" || true
    ;;
  run)
    shift
    in_container "$@"
    ;;
  *)
    sed -n '2,15p' "${BASH_SOURCE[0]}" | sed 's/^# \{0,1\}//'
    exit 2
    ;;
esac
