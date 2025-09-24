#!/usr/bin/env bash

set -euo pipefail

if [[ $EUID -ne 0 ]]; then
  echo "Run this script with sudo" >&2
  exit 1
fi

TARGET_USER="${SUDO_USER:-$(logname 2>/dev/null || id -un)}"

usb_path=$(find /sys/bus/usb/devices -maxdepth 1 -name '*:*' -type d 2>/dev/null | while read -r dev; do
  if [[ -f "$dev/idVendor" && -f "$dev/idProduct" ]]; then
    vid=$(<"$dev/idVendor")
    pid=$(<"$dev/idProduct")
    if [[ "$vid" == "0fcf" && ("$pid" == "1008" || "$pid" == "1009" || "$pid" == "1011" || "$pid" == "1006") ]]; then
      echo "$dev"
      break
    fi
  fi
done)

if [[ -z "$usb_path" ]]; then
  echo "Could not locate ANTUSB device; ensure it is attached." >&2
  exit 1
fi

device="$(basename "$usb_path")"
# set ACL for current user to access the USB device
chown "$TARGET_USER":"plugdev" "$usb_path"/device -R 2>/dev/null || true
chmod -R g+rw "$usb_path" 2>/dev/null || true

echo "Updated permissions for device $device"