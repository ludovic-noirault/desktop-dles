use tauri::Theme;

/// `None` means "follow the system".
fn parse_theme(theme: Option<&str>) -> Result<Option<Theme>, String> {
    match theme {
        None => Ok(None),
        Some("light") => Ok(Some(Theme::Light)),
        Some("dark") => Ok(Some(Theme::Dark)),
        Some(other) => Err(format!("unknown theme: {other}")),
    }
}

/// Sets the window theme here because `core:window:allow-set-theme` is not in `core:default`.
/// The command is declared in the `build.rs` app manifest and granted by `allow-set-theme` in
/// `capabilities/ui.json`.
#[tauri::command]
pub fn set_theme(window: tauri::Window, theme: Option<String>) -> Result<(), String> {
    window
        .set_theme(parse_theme(theme.as_deref())?)
        .map_err(|e| e.to_string())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn maps_the_three_inputs() {
        assert_eq!(parse_theme(None), Ok(None));
        assert_eq!(parse_theme(Some("light")), Ok(Some(Theme::Light)));
        assert_eq!(parse_theme(Some("dark")), Ok(Some(Theme::Dark)));
    }

    #[test]
    fn rejects_anything_else() {
        assert!(parse_theme(Some("blue")).is_err());
        assert!(parse_theme(Some("system")).is_err());
    }
}
