# bun-react-tailwind-template

To install dependencies:

```bash
bun install
```

To start a development server:

```bash
bun dev
```

To run for production:

```bash
bun start
```

This project was created using `bun init` in bun v1.2.21. [Bun](https://bun.com) is a fast all-in-one JavaScript runtime.

## Configuration

### WebSocket Configuration

The WebSocket connection is automatically configured based on the current page location:

- **Host & Port**: Automatically detected from `window.location.host`
- **Protocol**: `ws://` for HTTP, `wss://` for HTTPS
- **Path**: `/ws` (can be modified in `src/frontend/config.ts` if needed)

This approach ensures the application works in any deployment environment without hardcoding URLs.

### Deployment Examples

- **Development**: `ws://localhost:3000/ws`
- **Production**: `wss://yourdomain.com/ws`
- **Custom Port**: `ws://localhost:8080/ws`

**Note**: No environment variables needed for WebSocket configuration - it adapts automatically to the deployment environment.
