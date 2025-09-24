#!/usr/bin/env bash

set -euo pipefail

RULE_PATH="/etc/udev/rules.d/99-antusb.rules"
RULE_CONTENT='SUBSYSTEM=="usb", ATTR{idVendor}=="0fcf", ATTR{idProduct}=="1008", MODE="0660", GROUP="plugdev"'
GROUP_NAME="plugdev"

if [[ $EUID -ne 0 ]]; then
  echo "This script must be run with sudo or as root." >&2
  exit 1
fi

TARGET_USER="${SUDO_USER:-$(logname 2>/dev/null || id -un)}"
if [[ -z "$TARGET_USER" ]]; then
  echo "Unable to determine the target user." >&2
  exit 1
fi

if ! getent group "$GROUP_NAME" >/dev/null; then
  groupadd "$GROUP_NAME"
fi

usermod -a -G "$GROUP_NAME" "$TARGET_USER"

tmp_rule="$(mktemp)"
printf '%s\n' "$RULE_CONTENT" >"$tmp_rule"

rule_updated=0
if [[ ! -f "$RULE_PATH" ]] || ! cmp -s "$tmp_rule" "$RULE_PATH"; then
  install -m 0644 "$tmp_rule" "$RULE_PATH"
  rule_updated=1
fi

rm -f "$tmp_rule"

if [[ $rule_updated -eq 1 ]]; then
  udevadm control --reload
  udevadm trigger --attr-match=idVendor=0fcf --attr-match=idProduct=1008 || true
fi

echo "ANT+ udev rule ensured at $RULE_PATH"
echo "User '$TARGET_USER' added to group '$GROUP_NAME'"
echo "Replug the ANTUSB2 stick (or detach/attach via usbipd) and restart your shell to apply changes."

