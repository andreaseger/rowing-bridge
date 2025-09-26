# Rowing Bridge – Roadmap and Task List

High-level plan and actionable tasks to deliver a two-part tool:
- Web app: Connects to BLE FTMS or SmartRow rowing machines (and optional BLE HRM), controls activity, visualizes live metrics, and streams unified telemetry to backend via WebSocket.
- Backend service: Manages ANT+ USB dongle, exposes as Rowing Fitness Machine, mirrors control state, forwards unified telemetry to ANT+ broadcast so a Garmin watch can record the workout.

References: Existing PoCs in `docs/poc_web/` (`ftms_ble.html`, `smartrow.html`, `ant.html`) demonstrate device discovery, connection, and data shapes.

## Goals and Non-Goals
- Deliver a minimally viable end-to-end workout: connect → row → data rebroadcast over ANT+ → Garmin records.
- Unified telemetry model independent of source (FTMS vs SmartRow).
- TDD and API-first for all new modules.
- Non-goals: historical storage, auth, multi-user tenancy, cloud deploy.

## Architecture Overview
- Web App (Bun + React + Tailwind): Web Bluetooth for devices; WebSocket to backend; HMR for dev.
- Backend (Bun server): WebSocket endpoint; ANT+ bridge module (USB dongle) to broadcast rowing machine profile; shared schema validation.
- Specs: `/app/spec` holds OpenAPI (websocket handshake + control REST) and AsyncAPI (WS message schemas).

## Milestones
1) Foundations and Specs
2) Web App SmartRow BLE integration (priority)
3) Web App FTMS + HRM integrations
4) Unified Telemetry Validation (end-to-end)
5) Backend WS + ANT+ Bridge
6) End-to-End MVP
7) Hardening and UX polish

---

## Completed Tasks

- [x] Repo initialized with Bun React Tailwind template
- [x] PoCs present under `docs/poc_web/`
- [x] Analyze `docs/poc_web/*`
- [x] Create OpenAPI/AsyncAPI specs in `/app/spec`
- [x] Define unified telemetry data model
- [x] Implement SmartRow BLE connector in web app
- [x] Implement FTMS BLE connector in web app
- [x] Add recorder to FTMS impl
- [x] Parse SmartRow force-curve frames (x/y/z) and expose structured shape
  - Reverse engineered x/y/z frame format (ASCII 33-52 → force values 0-19)
  - Integrated force curve parsing into main SmartRow parser
  - Added comprehensive test suite (1600+ assertions)
  - Created complete documentation suite
  - Added edge case test documentation for hardware validation
 - [x] Replay feature: implement ReplayPlayer (TDD)
 - [x] Replay feature: add /replay page with drag-and-drop and controls
 - [x] Replay feature: wire server route /replay
 - [x] Replay feature: add smoke test for UI

## In Progress Tasks

- [x] WebSocket client in web app, send unified telemetry

## Future Tasks

- [ ] Align Telemetry type with actual available data from the rower
- [ ] Implement optional BLE HRM connector in web app
- [ ] Activity control UI (start/stop/reset)
- [ ] Live metrics UI (pace, stroke rate, power, distance, HR)
- [ ] Implement WebSocket server in backend
- [ ] Validate incoming telemetry against JSON Schema
- [ ] Implement ANT+ broadcast bridge
- [ ] Backend control mirroring and safety checks
- [ ] Minimal persistence of session summary (optional)
- [ ] CI script to validate OpenAPI/AsyncAPI
- [ ] SmartRow longer hardware session: record 5–10 min, save JSON, extend replay and stroke-rate consistency tests
- [ ] Decide SmartRow pace_avg behavior; update parser/mapping and tests
- [ ] Cleanup docs

---

## Detailed Task List

### 1) Foundations and Specs
- [x] Establish spec files under `/app/spec`:
  - `openapi.yaml`: REST endpoints (health, optional control)
  - `asyncapi.yaml`: WebSocket channels and message schemas
- [x] Define message contracts:
  - `telemetry.stream` (client→server): unified rowing samples
  - `control.command` (both ways): start/stop/reset, broadcast state
  - `server.event` (server→client): status, errors
- [ ] Document device capability detection and fallbacks.

### 2) Unified Telemetry Model
- [x] Design shape with required fields independent of source:
  - timestamp (ms), sampleIndex, strokeRate_spm, pace_s_500m, power_w,
    distance_m, totalTime_s, dragFactor (optional), heartRate_bpm (optional),
    calories_kcal (optional), splitN (optional)
- [x] Map FTMS characteristics to unified fields
- [x] Map SmartRow notifications to unified fields
- [x] Add JSON Schema; validate on both client and server

### 3) Web App BLE Connectors
- [x] SmartRow connector: scan service UUIDs, parse notifications, handshake
- [x] FTMS connector: scan, pair, subscribe to characteristics; control ops
- [ ] HRM connector (standard Heart Rate service)
- [x] Connection lifecycle handling (errors)
- [x] Unit tests using mock-ish notifications

### 4) Web App UI/UX
- [ ] Device selector (FTMS/SmartRow/HRM)
- [ ] Activity controls (start/stop/reset)
- [ ] Live metrics dashboard (large, workout-friendly)
- [ ] Error/status toasts
- [ ] Settings: units, display preferences

### 5) Backend Service
- [ ] Bun.serve WebSocket endpoint `/ws`
- [ ] Validate incoming telemetry against JSON Schema
- [ ] ANT+ bridge module: initialize dongle, broadcast rowing metrics
- [ ] Control mirroring (start/stop/reset) → ANT+ state
- [ ] Health endpoint `/healthz`
- [ ] E2E test harness (simulated client pushing samples)

### 6) End-to-End MVP
- [ ] Manual E2E: Connect to machine, push to backend, verify ANT+ seen by Garmin
- [ ] Capture example logs and document steps in `/docs`

### 7) Hardening & Tooling
- [ ] Add CI to validate spec files and run `bun test`
- [ ] Performance checks: WS backpressure, sample rate handling
- [ ] Error handling and retries, exponential backoff
- [ ] Minimal session summary generation

---

## Implementation Plan Notes
- Follow TDD: write failing tests for schema validation, BLE parsing adapters, WS framing.
- API-first: evolve `/app/spec/{openapi.yaml,asyncapi.yaml}` before coding.
- Reuse PoC parsing logic by extracting value decoding into pure functions with tests.
- Prefer simple data flow; avoid over-engineering; no DB for MVP.

### Relevant Files
- `app/spec/openapi.yaml` – REST endpoints spec (health, optional control)
- `app/spec/asyncapi.yaml` – WebSocket channel and message schemas
- `app/src/index.tsx` – Bun server entry
- `app/src/index.html` – Web UI entry
- `app/src/replay.html` – Replay page entry
- `app/src/App.tsx` – React app, UI and BLE connectors
- `app/src/replay.tsx` – Replay page entrypoint
- `app/src/frontend/replay/player.ts` – Replays Recorder JSON into telemetry and strokes
- `app/src/frontend/replay/ui.tsx` – React UI for replay controls and panels
- `app/src/tests/ui_replay_page.test.tsx` – UI smoke test for replay page
- `app/src/frontend/ftms/parser.ts` – FTMS Rowing Data parser
- `app/src/frontend/ftms/map.ts` – FTMS→unified telemetry mapper
- `app/src/frontend/ftms/client.ts` – FTMS BLE client (connect/start/stop)
- `app/src/frontend/smartrow/parser.ts` – SmartRow parser with force curve support
- `app/test_cases/smartrow-force-curve-edge-cases.md` – Edge case test documentation
- `docs/smartrow-force-curve-*.md` – Force curve documentation suite
- `docs/poc_web/*.html` – reference PoCs
