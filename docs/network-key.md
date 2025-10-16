# Network Keys

https://www.thisisant.com/developer/ant-plus/ant-plus-basics/network-keys

The ANT+ network key is to be used by devices that will communicate on the ANT+ network and strictly adhere to the ANT+ Device Profiles. The ANT-FS network key is similarly used strictly for ANT-FS applications. The Garmin Developer key is for use with the LiDar module and other Garmin developer products.

Important!
The ANT+ network key and RF frequency 2457MHz may only be used by ANT+ devices.

see network-keys.secret.yaml

Note that you need to be signed in as an ANT+ Adopter to access these keys, and that they should only be used on ANT+ devices (i.e. devices that comply with an ANT+ device profile). If you are simply using ANT to transmit data in a way that you have defined, then use the public network key which is programmed by default into ANT devices.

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
