use std::sync::Mutex;

use serde::Deserialize;
use tauri::webview::{NewWindowResponse, WebviewBuilder};
use tauri::{
    AppHandle, LogicalPosition, LogicalSize, Manager, Position, Rect, Size, State, Url, Webview,
    WebviewUrl,
};
use tauri_plugin_opener::OpenerExt;

use crate::blocking::{self, Bypass};

const GAME_PREFIX: &str = "game-";

// add_child blocks until the main thread builds the webview, so concurrent commands
// would interleave their create/hide steps. The main thread never takes this lock.
static VIEWS: Mutex<()> = Mutex::new(());

#[derive(Deserialize)]
pub struct PanelBounds {
    x: f64,
    y: f64,
    width: f64,
    height: f64,
    // Height of the page's own viewport (`window.innerHeight`), to find how far the
    // window's content view extends above it.
    #[serde(rename = "viewportHeight")]
    viewport_height: f64,
}

impl PanelBounds {
    // The panel's coordinates are relative to the page, but child webviews are placed
    // from the top of the content view. When the title bar overlaps that view the page
    // gets a safe-area inset, so the game must be pushed down by the same amount.
    fn with_inset(mut self, app: &AppHandle) -> Self {
        let ui_height = app.get_webview("ui").and_then(|ui| {
            let scale = ui.window().scale_factor().ok()?;
            Some(ui.size().ok()?.to_logical::<f64>(scale).height)
        });
        if let Some(ui_height) = ui_height {
            self.y += viewport_inset(ui_height, self.viewport_height);
        }
        self
    }

    fn position(&self) -> LogicalPosition<f64> {
        LogicalPosition::new(self.x, self.y)
    }

    fn size(&self) -> LogicalSize<f64> {
        LogicalSize::new(self.width, self.height)
    }

    fn rect(&self) -> Rect {
        Rect {
            position: Position::Logical(self.position()),
            size: Size::Logical(self.size()),
        }
    }
}

/// How far the `ui` webview's frame reaches above the page it displays.
fn viewport_inset(ui_height: f64, viewport_height: f64) -> f64 {
    (ui_height - viewport_height).max(0.0)
}

fn game_label(id: i64) -> String {
    format!("{GAME_PREFIX}{id}")
}

// Checked here as well as in the UI: the IPC boundary must hold on its own.
fn parse_game_url(url: &str) -> Result<Url, String> {
    let url = Url::parse(url).map_err(|e| e.to_string())?;
    if url.scheme() != "https" {
        return Err(format!("game URL must be https, got {}", url.scheme()));
    }
    Ok(url)
}

fn game_webviews(app: &AppHandle) -> Vec<Webview> {
    app.webviews()
        .into_values()
        .filter(|w| w.label().starts_with(GAME_PREFIX))
        .collect()
}

fn hide_games_except(app: &AppHandle, keep: Option<&str>) {
    for webview in game_webviews(app)
        .iter()
        .filter(|w| Some(w.label()) != keep)
    {
        if let Err(e) = webview.hide() {
            eprintln!("failed to hide {}: {e}", webview.label());
        }
    }
}

#[tauri::command]
pub async fn show_game(
    app: AppHandle,
    id: i64,
    url: String,
    bounds: PanelBounds,
) -> Result<(), String> {
    let _guard = VIEWS.lock().map_err(|e| e.to_string())?;
    let bounds = bounds.with_inset(&app);
    let url = parse_game_url(&url)?;
    let label = game_label(id);
    if let Some(webview) = app.get_webview(&label) {
        webview
            .set_bounds(bounds.rect())
            .map_err(|e| e.to_string())?;
        webview.show().map_err(|e| e.to_string())?;
    } else {
        let window = app.get_window("main").ok_or("main window not found")?;
        let opener = app.clone();
        // The webview starts on about:blank so the rules can be attached before the game's
        // first request.
        let blank = Url::parse("about:blank").map_err(|e| e.to_string())?;
        let builder = WebviewBuilder::new(&label, WebviewUrl::External(blank)).on_new_window(
            move |url, _features| {
                // Only web links leave the app: other schemes from an untrusted page
                // (file:, custom handlers) must not reach the OS.
                if matches!(url.scheme(), "http" | "https")
                    && let Err(e) = opener.opener().open_url(url.as_str(), None::<&str>)
                {
                    eprintln!("could not open {url} in the system browser: {e}");
                }
                NewWindowResponse::Deny
            },
        );
        let webview = window
            .add_child(builder, bounds.position(), bounds.size())
            .map_err(|e| e.to_string())?;
        // with_webview (inside attach) and navigate both go through the main thread's event
        // queue in order, so the rules are in place before the navigation starts.
        blocking::attach(&webview);
        webview.navigate(url).map_err(|e| e.to_string())?;
    }
    hide_games_except(&app, Some(&label));
    Ok(())
}

#[tauri::command]
pub async fn set_game_bounds(app: AppHandle, bounds: PanelBounds) -> Result<(), String> {
    let _guard = VIEWS.lock().map_err(|e| e.to_string())?;
    let bounds = bounds.with_inset(&app);
    for webview in game_webviews(&app) {
        webview
            .set_bounds(bounds.rect())
            .map_err(|e| e.to_string())?;
    }
    Ok(())
}

#[tauri::command]
pub async fn hide_games(app: AppHandle) -> Result<(), String> {
    let _guard = VIEWS.lock().map_err(|e| e.to_string())?;
    hide_games_except(&app, None);
    Ok(())
}

#[tauri::command]
pub async fn reload_game(
    app: AppHandle,
    bypass: State<'_, Bypass>,
    id: i64,
    url: String,
    blocking: bool,
) -> Result<(), String> {
    let _guard = VIEWS.lock().map_err(|e| e.to_string())?;
    let url = parse_game_url(&url)?;
    let label = game_label(id);
    let webview = app.get_webview(&label).ok_or("game webview not found")?;
    // A plain reload keeps a bypassed game bypassed: only the unblocked reload changes state.
    // Otherwise it re-applies the rules, which may have become ready after the game opened.
    // As in show_game, the queued with_webview calls run before the navigation.
    if !blocking {
        bypass.insert(&label);
        blocking::detach(&webview);
    } else if !bypass.contains(&label) {
        blocking::refresh(&webview);
    }
    webview.navigate(url).map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn close_game(
    app: AppHandle,
    bypass: State<'_, Bypass>,
    id: i64,
) -> Result<(), String> {
    let _guard = VIEWS.lock().map_err(|e| e.to_string())?;
    let label = game_label(id);
    bypass.remove(&label);
    match app.get_webview(&label) {
        Some(webview) => webview.close().map_err(|e| e.to_string()),
        None => Ok(()),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn inset_is_the_part_of_the_frame_above_the_page() {
        assert_eq!(viewport_inset(800.0, 768.0), 32.0);
        assert_eq!(viewport_inset(800.0, 800.0), 0.0);
        assert_eq!(viewport_inset(768.0, 800.0), 0.0);
    }

    #[test]
    fn game_label_is_prefixed() {
        assert_eq!(game_label(42), "game-42");
    }

    #[test]
    fn only_https_urls_are_accepted() {
        assert!(parse_game_url("https://example.com/play").is_ok());
        assert!(parse_game_url("http://example.com").is_err());
        assert!(parse_game_url("javascript:alert(1)").is_err());
        assert!(parse_game_url("not a url").is_err());
    }
}
