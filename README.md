# Rowing Bridge

Rowing Bridge is a two-part tool:
- A web app that connects to BLE rowing machines (FTMS or SmartRow) and an optional BLE heart-rate monitor, controls the session (start/stop/reset), visualizes live workout metrics, and streams unified telemetry to the backend over WebSocket.
- A backend service that manages an ANT+ USB dongle and broadcasts as a Rowing Fitness Machine, mirroring control state and forwarding telemetry so devices like Garmin watches can record the workout.

## Status
- Project scaffolded with Bun + React + Tailwind.
- Proofs of concept exist under `docs/poc_web/` for FTMS BLE, SmartRow BLE, and ANT+.

## Roadmap and Tasks
See `TASKS.md` for the detailed roadmap, milestones, and task list.

## Development
- Install deps: `cd app && bun install`
- Start frontend/backend dev server(s): coming in upcoming milestones
- Specs will live under `app/spec/` (OpenAPI for REST, AsyncAPI for WebSocket).

## Goals
- Unified telemetry schema regardless of source (FTMS or SmartRow)
- TDD and API-first workflow
- Minimal viable end-to-end: connect → row → rebroadcast over ANT+ → Garmin records