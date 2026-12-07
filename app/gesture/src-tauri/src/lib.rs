// Learn more about Tauri commands at https://tauri.app/develop/calling-rust/

use localsend_cli::sdk::WebShareServer;
pub mod commands;
use commands::{download_api, localsend, utils};
use tauri::async_runtime::Mutex;
use tauri::{Manager, WindowEvent};
pub struct AppState {
    pub server: Option<WebShareServer>,
    pub mock_sending_server: Option<WebShareServer>,
}
// Linux (WebKitGTK) disables getUserMedia by default: enable media streams and
// grant only camera/microphone permission requests. macOS and Windows need no code here.
#[cfg(target_os = "linux")]
fn linux_enable_camera(app: &tauri::App) {
    use tauri::Manager;
    use webkit2gtk::glib::prelude::*;
    use webkit2gtk::{PermissionRequestExt, SettingsExt, UserMediaPermissionRequest, WebViewExt};

    if let Some(window) = app.get_webview_window("main") {
        let _ = window.with_webview(|webview| {
            let view = webview.inner();
            if let Some(settings) = WebViewExt::settings(&view) {
                settings.set_enable_media_stream(true);
            }
            view.connect_permission_request(|_, request| {
                if request.is::<UserMediaPermissionRequest>() {
                    request.allow();
                    true
                } else {
                    false
                }
            });
        });
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_device_info::init())
        .plugin(tauri_plugin_os::init())
        .plugin(tauri_plugin_upload::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_opener::init())
        .invoke_handler(tauri::generate_handler![
            localsend::announce_and_discover,
            localsend::setup_mock_sending_server,
            localsend::get_discovered_devices,
            localsend::start_sharing_files,
            download_api::prepare_download,
            utils::media_thumbnail,
        ])
        .setup(|app| {
            #[cfg(target_os = "linux")]
            linux_enable_camera(app);
            app.manage(Mutex::new(AppState {
                server: None,
                mock_sending_server: None,
            }));
            Ok(())
        })
        .on_page_load(|ctx, _| {
            tauri::async_runtime::block_on(async move {
                let state = ctx.state::<Mutex<AppState>>();
                let mut state = state.lock().await;
                match std::mem::take(&mut state.server) {
                    Some(server) => {
                        server.shutdown().await;
                    }
                    _ => {}
                }
                match std::mem::take(&mut state.mock_sending_server) {
                    Some(server) => {
                        server.shutdown().await;
                    }
                    _ => {}
                }
            });
        })
        .on_window_event(|window, event| match event {
            WindowEvent::CloseRequested { .. } => {
                tauri::async_runtime::block_on(async move {
                    let state = window.state::<Mutex<AppState>>();
                    let mut state = state.lock().await;
                    match std::mem::take(&mut state.server) {
                        Some(server) => {
                            server.shutdown().await;
                        }
                        _ => {}
                    }
                });
            }
            _ => {}
        })
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
