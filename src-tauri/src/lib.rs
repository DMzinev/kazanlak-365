use base64::{engine::general_purpose::STANDARD as BASE64, Engine as _};
use serde::Serialize;
use serde_json::Value as JsonValue;
use std::path::Path;
use tauri::{AppHandle, Emitter};
#[cfg(desktop)]
use tauri::Manager;
use tauri_plugin_deep_link::DeepLinkExt;
#[cfg(desktop)]
use tauri_plugin_dialog::DialogExt;
use tauri_plugin_opener::OpenerExt;
use tauri_plugin_store::StoreExt;
#[cfg(desktop)]
use tauri_plugin_updater::UpdaterExt;

const STORE_FILENAME: &str = "k365-secure.json";
const ALLOWED_EXTERNAL_PREFIXES: &[&str] = &[
    "https://",
    "http://",
    "mailto:",
    "tel:",
    "waze://",
];

#[derive(Serialize)]
struct RuntimeInfo {
    platform: String,
    arch: String,
    version: String,
}

#[derive(Serialize)]
struct SaveFileResult {
    saved: bool,
    cancelled: bool,
    path: Option<String>,
}

#[derive(Serialize)]
struct UpdateCheckResult {
    available: bool,
    checked: bool,
    version: Option<String>,
    note: String,
}

pub fn is_allowed_external_url(raw: &str) -> bool {
    let trimmed = raw.trim();
    if trimmed.is_empty() {
        return false;
    }
    let lower = trimmed.to_ascii_lowercase();
    ALLOWED_EXTERNAL_PREFIXES
        .iter()
        .any(|prefix| lower.starts_with(prefix))
}

pub fn sanitize_filename(raw: &str) -> String {
    let base = Path::new(raw.trim())
        .file_name()
        .and_then(|s| s.to_str())
        .unwrap_or("kazanlak-365-export.bin");
    let cleaned: String = base
        .chars()
        .map(|c| {
            if c.is_ascii_alphanumeric() || matches!(c, '.' | '-' | '_') {
                c
            } else {
                '_'
            }
        })
        .collect();
    if cleaned.is_empty() {
        "kazanlak-365-export.bin".to_string()
    } else {
        cleaned
    }
}

pub fn decode_save_payload(
    content_text: Option<&str>,
    base64_data: Option<&str>,
) -> Result<Vec<u8>, String> {
    if let Some(b64_raw) = base64_data {
        let stripped = match b64_raw.split_once(",") {
            Some((_meta, rest)) if b64_raw.starts_with("data:") => rest,
            _ => b64_raw,
        };
        return BASE64
            .decode(stripped.trim())
            .map_err(|e| format!("Invalid base64 payload: {e}"));
    }
    if let Some(txt) = content_text {
        return Ok(txt.as_bytes().to_vec());
    }
    Err("No file content provided".to_string())
}

#[tauri::command]
fn k365_get_runtime_info(app: AppHandle) -> RuntimeInfo {
    RuntimeInfo {
        platform: std::env::consts::OS.to_string(),
        arch: std::env::consts::ARCH.to_string(),
        version: app.package_info().version.to_string(),
    }
}

#[tauri::command]
fn k365_get_current_deep_links(app: AppHandle) -> Result<Vec<String>, String> {
    app.deep_link()
        .get_current()
        .map(|urls| {
            urls.unwrap_or_default()
                .into_iter()
                .map(|url| url.to_string())
                .collect()
        })
        .map_err(|e| e.to_string())
}

#[tauri::command]
fn k365_open_external(app: AppHandle, url: String) -> Result<(), String> {
    if !is_allowed_external_url(&url) {
        return Err("URL scheme is not permitted".to_string());
    }
    app.opener()
        .open_url(url.trim(), None::<&str>)
        .map_err(|e| e.to_string())
}

#[tauri::command]
async fn k365_save_file(
    app: AppHandle,
    filename: String,
    content_text: Option<String>,
    base64_data: Option<String>,
) -> Result<SaveFileResult, String> {
    #[cfg(desktop)]
    {
        let bytes = decode_save_payload(content_text.as_deref(), base64_data.as_deref())?;
        let safe_name = sanitize_filename(&filename);

        let app_for_dialog = app.clone();
        let picked = tauri::async_runtime::spawn_blocking(move || {
            app_for_dialog
                .dialog()
                .file()
                .set_file_name(&safe_name)
                .blocking_save_file()
        })
        .await
        .map_err(|e| e.to_string())?;

        let Some(file_path) = picked else {
            return Ok(SaveFileResult {
                saved: false,
                cancelled: true,
                path: None,
            });
        };

        let dest = file_path.into_path().map_err(|e| e.to_string())?;
        std::fs::write(&dest, &bytes).map_err(|e| e.to_string())?;

        Ok(SaveFileResult {
            saved: true,
            cancelled: false,
            path: Some(dest.to_string_lossy().to_string()),
        })
    }
    #[cfg(not(desktop))]
    {
        let _ = (app, filename, content_text, base64_data);
        Ok(SaveFileResult {
            saved: false,
            cancelled: false,
            path: None,
        })
    }
}

#[tauri::command]
fn k365_store_get(app: AppHandle, key: String) -> Result<Option<String>, String> {
    let store = app.store(STORE_FILENAME).map_err(|e| e.to_string())?;
    Ok(store
        .get(&key)
        .and_then(|v| v.as_str().map(|s| s.to_string())))
}

#[tauri::command]
fn k365_store_set(app: AppHandle, key: String, value: String) -> Result<(), String> {
    let store = app.store(STORE_FILENAME).map_err(|e| e.to_string())?;
    store.set(key, JsonValue::String(value));
    store.save().map_err(|e| e.to_string())
}

#[tauri::command]
fn k365_store_remove(app: AppHandle, key: String) -> Result<(), String> {
    let store = app.store(STORE_FILENAME).map_err(|e| e.to_string())?;
    store.delete(&key);
    store.save().map_err(|e| e.to_string())
}

#[tauri::command]
async fn k365_check_update(app: AppHandle) -> UpdateCheckResult {
    #[cfg(desktop)]
    {
        let updater = match app.updater() {
            Ok(u) => u,
            Err(e) => {
                return UpdateCheckResult {
                    available: false,
                    checked: false,
                    version: None,
                    note: e.to_string(),
                };
            }
        };
        match updater.check().await {
            Ok(Some(update)) => UpdateCheckResult {
                available: true,
                checked: true,
                version: Some(update.version),
                note: "Update available".to_string(),
            },
            Ok(None) => UpdateCheckResult {
                available: false,
                checked: true,
                version: None,
                note: "Up to date".to_string(),
            },
            Err(e) => UpdateCheckResult {
                available: false,
                checked: false,
                version: None,
                note: e.to_string(),
            },
        }
    }
    #[cfg(not(desktop))]
    {
        let _ = app;
        UpdateCheckResult {
            available: false,
            checked: false,
            version: None,
            note: "Desktop updater not enabled on this platform".to_string(),
        }
    }
}

#[tauri::command]
async fn k365_install_update(app: AppHandle) -> Result<(), String> {
    #[cfg(desktop)]
    {
        let update = app
            .updater()
            .map_err(|e| e.to_string())?
            .check()
            .await
            .map_err(|e| e.to_string())?
            .ok_or_else(|| "No update available".to_string())?;
        log::info!("Installing Kazanlak 365 update {}", update.version);
        update
            .download_and_install(|_chunk, _total| {}, || {})
            .await
            .map_err(|e| e.to_string())?;
        // Windows installers exit the app themselves; other platforms need a relaunch.
        app.restart();
    }
    #[cfg(not(desktop))]
    {
        let _ = app;
        Err("Desktop updater not enabled on this platform".to_string())
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let prev_hook = std::panic::take_hook();
    std::panic::set_hook(Box::new(move |info| {
        log::error!("Kazanlak 365 panic: {info}");
        prev_hook(info);
    }));

    #[cfg_attr(mobile, allow(unused_mut))]
    let mut builder = tauri::Builder::default();

    #[cfg(desktop)]
    {
        builder = builder.plugin(tauri_plugin_single_instance::init(|app, argv, _cwd| {
            if let Some(win) = app.get_webview_window("main") {
                let _ = win.show();
                let _ = win.set_focus();
            }
            for arg in argv {
                if arg.starts_with("kazanlak365://") {
                    let _ = app.emit("k365-deep-link", arg);
                }
            }
        }));
    }

    builder
        .plugin(
            tauri_plugin_log::Builder::new()
                .level(log::LevelFilter::Info)
                .build(),
        )
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_store::Builder::new().build())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_deep_link::init())
        .setup(|app| {
            #[cfg(desktop)]
            app.handle()
                .plugin(tauri_plugin_updater::Builder::new().build())?;

            let handle = app.handle().clone();
            app.deep_link().on_open_url(move |event| {
                for url in event.urls() {
                    let _ = handle.emit("k365-deep-link", url.to_string());
                }
            });
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            k365_get_runtime_info,
            k365_get_current_deep_links,
            k365_open_external,
            k365_save_file,
            k365_store_get,
            k365_store_set,
            k365_store_remove,
            k365_check_update,
            k365_install_update,
        ])
        .run(tauri::generate_context!())
        .expect("error while running Kazanlak 365 application");
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_allowed_external_urls() {
        assert!(is_allowed_external_url("https://www.google.com/maps/dir/?api=1"));
        assert!(is_allowed_external_url("http://localhost:3000"));
        assert!(is_allowed_external_url("mailto:museum.iskra.kz@abv.bg"));
        assert!(is_allowed_external_url("tel:+35943163762"));
        assert!(is_allowed_external_url("waze://?ll=42.62,25.39"));

        assert!(!is_allowed_external_url(""));
        assert!(!is_allowed_external_url("file:///C:/Windows/System32/cmd.exe"));
        assert!(!is_allowed_external_url("javascript:alert(1)"));
        assert!(!is_allowed_external_url("cmd.exe /c whoami"));
    }

    #[test]
    fn test_decode_save_payload() {
        let txt = decode_save_payload(Some("{\"ok\":true}"), None).unwrap();
        assert_eq!(txt, b"{\"ok\":true}");

        let b64 = decode_save_payload(None, Some("data:image/png;base64,SGVsbG8=")).unwrap();
        assert_eq!(b64, b"Hello");

        assert!(decode_save_payload(None, None).is_err());
    }

    #[test]
    fn test_sanitize_filename() {
        assert_eq!(sanitize_filename("../../evil.json"), "evil.json");
        assert_eq!(sanitize_filename("plaque-test.png"), "plaque-test.png");
    }
}
