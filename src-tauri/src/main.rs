#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use std::{
    io::{BufRead, BufReader, Write},
    net::{TcpListener, TcpStream},
    sync::{Arc, Mutex},
    time::{Duration, Instant},
};
use tauri::{webview::NewWindowResponse, Manager, Url, WebviewWindowBuilder};

const APP_ORIGIN: &str = if cfg!(windows) {
    "https://tauri.localhost"
} else {
    "tauri://localhost"
};

fn external_url(url: &Url) -> bool {
    let loopback = matches!(url.host_str(), Some("localhost" | "127.0.0.1"));
    url.host().is_some()
        && url.username().is_empty()
        && url.password().is_none()
        && (url.scheme() == "https" || (url.scheme() == "http" && loopback))
}

type Pending = Arc<Mutex<Option<(String, Instant)>>>;

fn callback(stream: &mut TcpStream, expected: &Pending, app: &tauri::AppHandle) -> Option<()> {
    use std::io::Read;
    stream.set_read_timeout(Some(Duration::from_secs(2))).ok()?;
    let mut line = String::new();
    BufReader::new(stream.take(8192))
        .read_line(&mut line)
        .ok()?;
    let target = line.strip_prefix("GET ")?.strip_suffix(" HTTP/1.1\r\n")?;
    if !target.starts_with("/callback?") {
        return None;
    }
    let url = Url::parse(&format!("http://127.0.0.1{target}")).ok()?;
    let values = |key: &str| {
        url.query_pairs()
            .filter(|(k, _)| k == key)
            .map(|(_, v)| v.into_owned())
            .collect::<Vec<_>>()
    };
    let states = values("state");
    let codes = values("code");
    let errors = values("error");
    let mut pending = expected.lock().ok()?;
    let (state, started) = pending.as_ref()?;
    if started.elapsed() > Duration::from_secs(600)
        || states.as_slice() != [state.as_str()]
        || !matches!((codes.len(), errors.len()), (1, 0) | (0, 1))
    {
        return None;
    }
    let mut destination = Url::parse(APP_ORIGIN)
        .ok()?
        .join("/old_mastodon/signed-in/")
        .ok()?;
    destination.set_query(url.query());
    app.get_webview_window("main")?.navigate(destination).ok()?;
    pending.take();
    Some(())
}

fn main() {
    tauri::Builder::default().setup(|app| {
        // Reserve the exact address before registering it on the selected instance.
        let listener = TcpListener::bind(("127.0.0.1", 0))?;
        let redirect = format!("http://{}/callback", listener.local_addr()?);
        let expected: Pending = Arc::default();
        let session = expected.clone();
        let window = WebviewWindowBuilder::from_config(app, &app.config().app.windows[0])?
            .initialization_script(format!(
                "if(location.origin === '{APP_ORIGIN}') Object.defineProperty(window,'oldMastodonDesktopCallback',{{value:'{redirect}'}});"
            ))
            .on_navigation(move |url| {
                if url.as_str().starts_with(&format!("{APP_ORIGIN}/")) { return true; }
                if external_url(url) && url.path() == "/oauth/authorize" {
                    let mut fields = url.query_pairs();
                    let matches_callback = fields.clone().any(|(k,v)| k == "redirect_uri" && v == redirect);
                    if let Some((_, state)) = fields.find(|(k,_)| k == "state") {
                        if matches_callback && state.len() == 64 && state.bytes().all(|b| b.is_ascii_hexdigit()) {
                            *session.lock().unwrap() = Some((state.into_owned(), Instant::now()));
                            let _ = open::that_detached(url.as_str());
                        }
                    }
                } else if external_url(url) {
                    let _ = open::that_detached(url.as_str());
                }
                false
            })
            .on_new_window(|url, _| {
                if external_url(&url) { let _ = open::that_detached(url.as_str()); }
                NewWindowResponse::Deny
            });
        window.build()?;
        let handle = app.handle().clone();
        std::thread::spawn(move || {
            for mut stream in listener.incoming().flatten() {
                let status = if callback(&mut stream, &expected, &handle).is_some() {
                    "200 OK"
                } else { "400 Bad Request" };
                let _ = write!(stream, "HTTP/1.1 {status}\r\nCache-Control: no-store\r\nContent-Type: text/plain\r\nConnection: close\r\n\r\nReturn to Old Mastodon.");
            }
        });
        Ok(())
    }).run(tauri::generate_context!()).expect("could not start Old Mastodon");
}
