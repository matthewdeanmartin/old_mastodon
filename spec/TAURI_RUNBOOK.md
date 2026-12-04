# Build and run the Tauri desktop edition

Old Mastodon Desktop packages the eight web clients and picker in a Tauri 2 WebView. Windows with WebView2 is the initial desktop target. The desktop application and a localhost server can run at the same time. Desktop assets are embedded in the executable. The browser, PWA and superapp continue to use the public static build.

## Run from a checkout

Install the Windows prerequisites (Rust stable with the MSVC toolchain, Visual Studio C++ Build Tools and WebView2), Git, Node.js 24 and npm. Install the four frontend dependency sets following [Self-hosting](../docs/SELF_HOSTING.md). From the repository root run:

```sh
npm run desktop:prepare
cargo run --locked --manifest-path src-tauri/Cargo.toml
```

Choose a version and sign in to your server. Approve in the system browser, then return to the application. The OS browser and desktop app have separate sessions. The app binds an ephemeral loopback callback port, so a server may request approval again after restarting the app.

To build an optimized standalone executable, run:

```sh
cargo build --release --locked --manifest-path src-tauri/Cargo.toml
```

The executable is at `src-tauri/target/release/old-mastodon-desktop.exe`. To generate the configured Windows NSIS installer, install Tauri CLI 2 (`cargo install tauri-cli --version '^2' --locked`), then run `cargo tauri build` from the repository root. The CLI runs the frontend preparation hook. Installer output is under `src-tauri/target/release/bundle/nsis/`. Release signing is a separate distribution step. [Windows prerequisites](https://v2.tauri.app/start/prerequisites/)

## Security model

Desktop staging excludes a web deployment's `old-mastodon.json`. Its superapp stays registered for that deployment's HTTPS callback while the desktop app registers its own loopback callback.

The native build stages a copy of the static site beneath its original project path and removes the browser install control from that copy. Each page keeps its web CSP. Tauri adds a response CSP and a Permissions Policy disabling motion sensors, location, camera and microphone. These headers govern the bundled documents. The WebView's support determines enforcement of individual browser features. There are no application IPC commands or native capabilities granted to the frontend.

The Rust host opens external HTTP(S) destinations in the system browser (HTTP is restricted to loopback). OAuth carries the existing S256 PKCE challenge and random state. The receiver accepts the expected state and code or denial, then hands the response to the bundled callback page. The clients exchange the code and maintain their existing WebView session storage and optional persistent sign-in. This edition follows Mawkingbird Native's separation of the browser login from the desktop window. Its OS credential store and Rust API transport are separate design choices. Old Mastodon's historical clients still perform authenticated HTTP and streaming in the WebView.

Verify the picker, each version URL and settings. Check OAuth approval, denial, sign-out and a restart. Confirm that the system browser opens external links. Inspect a bundled HTML response in WebView2 for both policy headers. In its console, `document.featurePolicy.allowsFeature('accelerometer')` should return false. The public installable web build should still show its installation control. [Tauri HTTP headers](https://v2.tauri.app/security/http-headers/)

After a debug build, run `node scripts/smoke-desktop.mjs` to check the headers and all eight clients in WebView2. Add `--oauth` to exercise the system-browser handoff and token exchange against a temporary loopback fixture.
