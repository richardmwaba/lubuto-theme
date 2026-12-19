#!/usr/bin/env bash
# Runs inside the container session. Writes the shell's JavaScript, its
# stylesheet sources and mutter's GIR files to /work/ref, and the package
# versions to /work/ref/versions.txt. St and Shell ship typelibs only;
# inspect them from gjs.

set -euo pipefail

ref=/work/ref
rm -rf "$ref"
mkdir -p "$ref/gir"

rpm -q gnome-shell mutter gtk4 gtk3 libadwaita gjs > "$ref/versions.txt"

for bundle in /usr/lib64/gnome-shell/libshell-*.so /usr/share/gnome-shell/*.gresource; do
  for path in $(gresource list "$bundle"); do
    mkdir -p "$ref/$(basename "$bundle")$(dirname "$path")"
    gresource extract "$bundle" "$path" > "$ref/$(basename "$bundle")$path"
  done
done

cp /usr/lib64/mutter-*/*.gir "$ref/gir/"
find /usr/lib64/gnome-shell /usr/share/gnome-shell -name '*.gir' -exec cp {} "$ref/gir/" \;
