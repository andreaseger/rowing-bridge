#!/usr/bin/env bash

set -euo pipefail

chgrp plugdev /dev/bus/usb/*/*
chmod g+rw /dev/bus/usb/*/*

echo "Updated permissions for device $device"