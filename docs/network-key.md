# Network Keys

The network keys are listed on Garmin's ANT developer site (formerly thisisant.com):
https://developer.garmin.com/ant-program/ant-ant-plus/network-keys/

The ANT+ network key is to be used by devices that will communicate on the ANT+ network and strictly adhere to the ANT+ Device Profiles. The ANT-FS network key is similarly used strictly for ANT-FS applications. The Garmin Developer key is for use with the LiDar module and other Garmin developer products.

Important!
The ANT+ network key and RF frequency 2457MHz may only be used by ANT+ devices.

The keys are subject to the ANT+ Adopter Agreement and should only be used on ANT+ devices (i.e. devices that comply with an ANT+ device profile). If you are simply using ANT to transmit data in a way that you have defined, then use the public network key which is programmed by default into ANT devices.

## Which key to use

Rowing Bridge needs the **ANT+** key, **64-bit key systems** variant (8 bytes). Not the 128-bit variant, and not ANT-FS, Garmin Developer or Public. With the default public key (all zeros) Garmin watches won't find the device.

The Garmin page lists the key as a byte list (`0xAB, 0xCD, ...`). Rowing Bridge expects it as 16 hex characters in a row: drop the `0x` prefixes, commas and spaces and keep the byte order. Case doesn't matter.

Example with made-up values: `0x12, 0x34, 0x56, 0x78, 0x9A, 0xBC, 0xDE, 0xF0` → `123456789ABCDEF0`

Enter it in the app under Settings → "Network Key" and click "Save ANT+ Settings", or provide it via `secret.json` (see below).

## Runtime Configuration via Kubernetes Secrets

The application can load the ANT+ network key from a mounted secret file at `/secret.json`. This is useful for containerized deployments where secrets should not be baked into the image.

### Configuration Priority

1. **localStorage** - If a network key is stored in browser's localStorage (non-default), it takes precedence
2. **Mounted secret.json** - If no custom key is in localStorage, the app attempts to load from `/secret.json`
3. **Default key** - Falls back to the default public network key if neither above is available

### File Format

The `/secret.json` file must have the following structure:

```json
{
  "ant-network-key": "0123456789abcdef"
}
```

The network key must be a 16-character hexadecimal string (8 bytes).

### Kubernetes Deployment Example

Create a Kubernetes Secret:

```bash
kubectl create secret generic rowing-bridge-secrets --from-literal=ant-network-key="0123456789abcdef"
```

Mount it in your Deployment manifest:

```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: rowing-bridge
spec:
  template:
    spec:
      containers:
        - name: rowing-bridge
          image: rowing-bridge:latest
          ports:
            - containerPort: 80
          volumeMounts:
            - name: secret-volume
              mountPath: /usr/share/nginx/html/secret.json
              subPath: secret.json
      volumes:
        - name: secret-volume
          secret:
            secretName: rowing-bridge-secrets
            items:
              - key: ant-network-key
                path: secret.json
                mode: 0644
```

### Error Handling

The application gracefully handles missing or invalid `/secret.json` files:

- If the file is not found (404), it's silently ignored
- If the file is not valid JSON, the error is silently ignored
- If the JSON structure is invalid or the key is missing, the error is silently ignored
- If the network key format is invalid (not 16 hex characters), the error is silently ignored

In all error cases, the application falls back to the default key or whatever was in localStorage.
