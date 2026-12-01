# Thermal Atlas architecture

Thermal Atlas is a local-first engineering workbench. The numerical core is kept
independent from the HTTP server, browser interface and operating-system launcher
so that numerical work can be tested without a browser or network dependency.

## System overview

```mermaid
flowchart LR
    User[Engineer on a local computer] --> Launcher[Windows Launch.exe]
    Launcher --> Server["LocalServer<br/>127.0.0.1 + random session token"]
    Host["macOS / Linux browser_host"] --> Server
    Server --> UI["React + TypeScript interface<br/>bundled static assets"]
    UI --> API[Local JSON and binary API]
    API --> Numerics[C++17 numerical core]
    API --> Jobs[Bounded background job queue]
    API --> Parsers[STL and thermal CSV parsers]
    API --> Hardware[Simulated device adapter]
    Numerics --> Thermal3D["3D finite volume: cube and neck<br/>Jacobi / Gauss-Seidel / diagonal PCG"]
    Numerics --> FEA[1D finite-element heat solver]
    Numerics --> Backprop[Backpropagation + finite-difference check]
    Numerics --> Batch[Serial/parallel batch solver]
    Jobs --> Batch
    Jobs --> Verify[Module verification jobs]
    Parsers --> Geometry[Geometry and field summaries]
    Hardware --> Telemetry[Simulated telemetry + recovery]
    FEA --> Results["Local API results"]
    Backprop --> Results
    Batch --> Results
    Geometry --> Results
    Telemetry --> Results
    Results --> UI
    Thermal3D --> Results
    Verify --> Results
    UI --> Download["Browser JSON download"]
    CLI["Command-line tools"] --> Numerics
    CLI --> Export["Atomic local file exports"]
```

## Two studies on one static deployment

```mermaid
flowchart TD
    V[Vercel static files] --> B[Solver Lab /]
    V --> F[Clampforge /clamp.html]
    B --> W[Worker running Emscripten C++ solver]
    W --> R[React solver comparison and JSON]
    F --> P[Packed nominal mesh for initial display]
    F --> C[Worker running Replicad and OpenCascade WASM]
    C --> T[Tessellated edited solid]
    T --> A[Cell classification and boundary assembly]
    A --> S[Typed-array diagonal PCG or implicit heat-up]
    S --> D[Three.js field and study JSON]
    C --> E[STEP and projected drawing]
    V --> H[Held-out surrogate and mesh study data]
    H --> F
```

The browser downloads the study assets and computes locally. The surrogate estimates the nominal split-cooling response at fixed geometry. **Confirm with solver** checks the selected conductances against a numerical solve. The desktop loopback service below is a separate entry point.

## Local request flow

```mermaid
sequenceDiagram
    participant U as User
    participant L as Launch.exe
    participant S as LocalServer
    participant W as React UI
    participant C as C++ core
    U->>L: Start application
    L->>S: Start loopback-only server
    S-->>L: Random port and session token
    L->>S: Health check with token
    L->>W: Open local session URL
    W->>S: Cookie-backed request to /api/fea
    S->>C: Validate bounded input and solve mesh
    C-->>S: Temperatures, errors and convergence data
    S-->>W: JSON result
    W-->>U: Plot, table and Export JSON control
```

## Component responsibilities

| Layer | Main files | Responsibility |
|---|---|---|
| Numerical core | `src/core/numerics.*` | 1D rod finite-element solution, analytical comparison, backpropagation and gradient checking. |
| Batch compute | `src/core/batch.*` | Deterministic batch generation, serial/parallel solving, cancellation and equivalence comparison. |
| Job management | `src/core/jobs.*` | Bounded background queue, progress, cancellation and result lifecycle. |
| Input parsing | `src/core/parsers.*` | ASCII STL and thermal CSV validation plus summary statistics. |
| Hardware simulation | `src/core/hardware.*` | Explicitly simulated device discovery, connection, telemetry and recovery. |
| Verification | `src/core/verification.*` | Cross-module checks for gradients, batching, parsers and simulated recovery. |
| Local platform | `src/platform/atomic_file.*` | Safe local result exports using staging and atomic publication. |
| Local server | `src/server/server.*` | Loopback HTTP server, session control, static assets and bounded API endpoints. |
| Windows launcher | `Launch/main.cpp` | Single-instance GUI, local service start, health check, browser opening and smoke test. |
| Browser UI | `web/src/` | React visualisation, forms, charts, geometry view, job progress and result export. |
| CLI and benchmark | `src/cli/`, `tools/` | Command-line reports, repeatable benchmark, sample-data generation and local browser host. |

## Solver Lab extension

`src/core/thermal3d.*` assembles the same anchored diffusion system for all three methods. `src/cli/solver_evaluate.cpp` measures repeated solves independently of HTTP. The React Solver Lab displays solid-cell temperature fields and true residual histories; JSON export preserves the computed result.

`POST /api/solver-study` validates a bounded interactive resolution (n <= 12). Larger n=24 comparisons use the CLI. The Windows transport patch consumes bounded rejected request bodies before replying; the two-second socket read timeout is per read, not an overall request deadline.

## API surface

The local server accepts only requests on `127.0.0.1`. The application exposes
bounded endpoints for:

- `/api/fea` for finite-element input, solution and convergence comparison.
- `/api/backprop` for forward pass, gradients and finite-difference errors.
- `/api/hardware` for simulated device status and recovery history.
- `/api/stl` and `/api/csv` for parsed file summaries, plus binary variants for
  local visualisation payloads.
- `/api/jobs/*` for batch and verification jobs, progress events and cancellation.
- `/api/health` for launcher readiness checks.

The UI is served as static files from the local `web` directory. It uses the same
server and session as the API; it does not call an external service.

## Security and safety boundaries

- The server binds only to loopback (`127.0.0.1`) and selects a local port.
- A random session token is required before the browser receives a strict
  same-site, HTTP-only session cookie.
- Host and Origin checks reject requests that are not local to the active server.
- The server sets content security, frame, MIME-sniffing, referrer and no-store
  response headers.
- Requests have payload-size limits; FEA input has a shallow JSON shape and
  mesh-size limit; job capacity, stream count and stream duration are bounded.
- Static-file serving canonicalises paths and permits only expected asset types.
- Core numerical code is prevented at build time from importing web/server/OS
  dependencies, preserving its testability and limiting coupling.
- Hardware behaviour is simulated. The project does not claim physical device
  control or real sensor telemetry.

## Verification path

```mermaid
flowchart TD
    Unit[C++ unit tests] --> Core[Numerical, parsing, batch, job and export checks]
    Core --> CTest[CTest]
    FEA[Four meshes: 10, 20, 40 and 80 elements] --> Convergence[Compare midpoint errors and observed order]
    Backprop[Analytic gradients] --> FD[Finite-difference gradient comparison]
    Batch[One worker and parallel workers] --> Parity[Compare numerical outputs]
    Launcher[Launch.exe smoke test] --> Ready[Loopback health + FEA readiness]
    Browser[Browser audit] --> UX[UI flows, responsive states and exported result checks]
    CTest --> Evidence[Results and documentation]
    Convergence --> Evidence
    FD --> Evidence
    Parity --> Evidence
    Ready --> Evidence
    UX --> Evidence
```

The finite-element verification uses a one-dimensional rod with a known analytical
solution. With the supplied reference case, midpoint errors for 10, 20, 40 and 80
elements are 1.25, 0.3125, 0.078125 and 0.01953125 degrees Celsius. Each mesh
doubling reduces the error by approximately four, demonstrating second-order
convergence for this midpoint measure.

## Build and runtime boundaries

- CMake builds static C++ libraries for the core, platform and server layers, then
  builds the launcher, command-line tools and tests.
- The React application is built separately with npm/Vite into `web/dist`.
- When `web/dist` exists, CMake copies it beside the launcher so the packaged
  Windows application remains local and offline after installation.
- The Windows release uses the static MSVC runtime configuration specified in
  `CMakeLists.txt`.
- `Launch.exe --smoke-test --out <file>` measures local readiness and writes a
  JSON result. It is a focused launch/health/FEA check, not full UI acceptance.

For setup and execution commands, see the [README](../README.md). For numerical
evidence, see the project results and verification documentation.

## Static browser Solver Lab

The [live browser edition](https://thermal-atlas-workbench.vercel.app/) is built with `npm --prefix web run build:demo` and published from `web/dist-demo`. It calls the same C++ thermal solver compiled to WebAssembly, running in a dedicated Web Worker. The desktop application continues to use the loopback HTTP API and native C++ library; the static demo does not require or contact that API.

```mermaid
flowchart LR
    Static["Static host: web/dist-demo"] --> App["React + TypeScript Solver Lab"]
    App --> Worker["Same-origin Web Worker"]
    Worker --> Wasm["C++17 solver module"]
    Wasm --> Matrix["Bounded finite-volume matrix"]
    Matrix --> Solvers["Jacobi / Gauss-Seidel / diagonal PCG"]
    Solvers --> Result["Temperature field + residuals + heat balance"]
    Result --> App
    App --> Export["Client-side JSON download"]
```

The static build has a restrictive same-origin content security policy with the browser's WebAssembly execution permission. It makes no external calculation requests and sends no data to a server. The interactive grid is limited to 12 cells per axis; larger evaluation grids run through the native CLI. The [verification checkpoint](extension/VERIFICATION_2026-11-18.md) records the initial deployment checks.

### Browser components

| Component | Role |
|---|---|
| `web/src/demo.tsx` | Tracks requested settings separately from the completed study, selects the displayed solver and exports its complete study JSON. Stale settings disable export until the next comparison. |
| `web/src/browser-solver.ts` and `web/public/wasm/worker.mjs` | Send the grid and geometry to a dedicated worker, validate the request and return results to the interface. |
| `src/cli/browser_bridge.cpp` and `src/core/thermal3d.cpp` | Expose the shared 3D calculation to the browser module and native comparison tool. |
| `web/src/ThermalField.tsx` | Displays computed temperatures with instanced cells, clipping planes, camera presets, keyboard inspection and a static fallback. |
| `web/src/ResidualChart.tsx` | Plots the recorded residual histories on a logarithmic scale and reads values at a selected iteration. |
| `vercel.json` | Configures the static build, published directory and security headers. |

Theme, motion, slicing and display rounding belong to the presentation layer. They do not modify the exported numerical results. For downloads, prerequisites and platform-specific commands, see the [run guide](../README.md).
