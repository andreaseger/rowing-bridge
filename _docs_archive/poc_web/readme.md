# Web / Browser based PoCs for FMTS-BLE & ANT

## FTMS-BLE

- using web-bluetooth
- connection quite nice, only select device in browser. No popup etc on smartrow phone.
- PoC has stay-awake stuff

## ANT+

- using web-usb
- needs WinUSB driver -> https://zadig.akeo.ie/ (setup for the ANT dongle)
- use ANT+ network-key (not the public one)
- deviceID needs to stay fixed (it's how devices are identified on a watch)
- Manufacturer, Model, HW/SW Rev don't matter

## Smartrow

- using web-bluetooth
- connecting directly to the Smartrow (not going through the smartrow App proxy)
