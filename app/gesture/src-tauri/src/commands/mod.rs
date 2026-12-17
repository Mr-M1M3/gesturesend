use tokio::sync::Mutex;
type AppState<'a> = tauri::State<'a, Mutex<crate::AppState>>;

pub mod download_api;
pub mod localsend;
pub mod utils;
