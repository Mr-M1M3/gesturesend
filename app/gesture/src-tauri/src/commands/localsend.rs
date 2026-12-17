use crate::commands::AppState;
use localsend_cli::sdk::{DeviceType, HttpChannel, ProtocolType, WebShareConfig, WebShareServer};
use serde::Serialize;
use std::time::{SystemTime, UNIX_EPOCH};
use std::{collections::HashMap, path::PathBuf};
use tauri::{AppHandle, Manager, Url};
use tauri_plugin_os::{self as OsInfo, OsType};

fn generate_fake_sha256() -> String {
    // Seed from nanosecond timestamp and stack address for entropy
    let time = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap()
        .as_nanos() as u64;
    let addr = &time as *const u64 as u64;

    let mut state = time ^ addr.wrapping_mul(0x9E3779B97F4A7C15);

    (0..64)
        .map(|_| {
            // SplitMix64: high-quality randomness, no deps
            state = state.wrapping_add(0x9E3779B97F4A7C15);
            let mut z = state;
            z = (z ^ (z >> 30)).wrapping_mul(0xBF58476D1CE4E5B9);
            z = (z ^ (z >> 27)).wrapping_mul(0x94D049BB133111EB);
            z ^= z >> 31;

            b"0123456789abcdef"[(z >> 33) as usize & 0xF] as char
        })
        .collect()
}

#[tauri::command]
pub async fn announce_and_discover(
    app_state: AppState<'_>,
    alias: Option<String>,
    model: Option<String>,
) -> Result<(), ()> {
    println!("locking app state: announce_and_discover");
    let now = std::time::Instant::now();
    let mut state = app_state.lock().await;
    println!(
        "locking at announce_and_discover took took: {:?}",
        now.elapsed()
    );
    // we shutdown if existing server is listening to watch out for address in use errors
    if let Some(server) = std::mem::take(&mut state.server) {
        server.shutdown().await;
    }
    let device_type = match OsInfo::type_() {
        OsType::Android | OsType::IOS => Some(DeviceType::Mobile),
        OsType::Linux | OsType::Macos | OsType::Windows => Some(DeviceType::Desktop),
    };
    let server = WebShareServer::setup(WebShareConfig {
        alias: alias.clone(),
        port: option_env!("PORT").map(|v| v.parse().unwrap()),
        model,
        device_type,
        fingerprint: None,
    })
    .await
    .unwrap();
    for addr in server.handle.local_addresses() {
        println!(
            "{} server is running at: http://{addr}",
            alias.clone().unwrap_or("no_alias".into())
        );
    }
    state.server = Some(server);
    Ok(())
}

// async fn
#[derive(serde::Serialize)]
pub struct SerializableDiscoveredDevice {
    alias: String,
    fingerprint: String,
    model: Option<String>,
    platform: Option<String>,
    url: Url,
}
#[tauri::command]
pub async fn get_discovered_devices(
    app_state: AppState<'_>,
) -> Result<Vec<SerializableDiscoveredDevice>, String> {
    println!("locking app state: get_discovered_devices");
    let now = std::time::Instant::now();
    let app_state = app_state.lock().await;
    println!(
        "locking at get_discovered_devices took took: {:?}",
        now.elapsed()
    );
    if let Some(ref server) = app_state.server {
        return Ok(server
            .discovered_download_servers()
            .into_values()
            .filter_map(|device| {
                if !device.download {
                    println!("device found but no web server is enabled: {:#?}", device);
                    return None;
                }
                let HttpChannel {
                    host,
                    port,
                    protocol,
                } = device.http().unwrap();

                let protocol = match protocol {
                    ProtocolType::Http => "http".to_string(),
                    ProtocolType::Https => "https".to_string(),
                };
                return Some(SerializableDiscoveredDevice {
                    // keep the url field on top or else,
                    // usage of host and port keeps the ref alive
                    // leaving us unable to move out fingerprint, alias and other owned types
                    url: Url::parse(format!("{protocol}://{host}:{port}").as_str()).unwrap(),
                    fingerprint: device.fingerprint,
                    alias: device.alias,
                    model: device.device_model,
                    platform: match device.device_type {
                        Some(DeviceType::Desktop) => Some("desktop".into()),
                        Some(DeviceType::Mobile) => Some("mobile".into()),
                        _ => None,
                    },
                });
            })
            .collect());
    } else {
        println!("app state is None");
        return Err("Oops, unrecoverable error.".into());
    }
}

#[derive(Serialize, Clone)]
struct StartedSharingEventPayload {
    not_sharable_paths: HashMap<PathBuf, String>,
    total_shared_bytes: u64,
}
#[derive(Serialize)]
pub struct ServerInfo {
    pub alias: String,
    pub fingerprint: String,
}
#[tauri::command]
pub async fn start_sharing_files(
    app_state: AppState<'_>,
    paths: Vec<PathBuf>,
    app_handle: AppHandle,
) -> Result<ServerInfo, ()> {
    println!("locking app state: start_sharing_files");
    let now = std::time::Instant::now();
    let mut state = app_state.lock().await;
    println!(
        "locking at start_sharing_files took took: {:?}",
        now.elapsed()
    );
    let server = std::mem::take(&mut state.server);

    // we don't .unwrap() directly while calling start_sharing() because,
    // that would consume inner WebShareServer and because, we are not storing it,
    // it would create a temporary variable to pass that mutable ref
    // and after the call ends, that temporary variable gets dropped
    // which drops inner fields too. that's why WebShareServer::stoop_tx gets dropped
    // resulting in server_stop_rx to complete which ultimately stops the server amd the server stops listening
    let mut server = server.unwrap();
    let (_not_sharable_paths, _total_shared_bytes, _download_handler) =
        server.start_sharing(paths).await.unwrap();
    println!("sharing server started, firing tauri event");
    // we don't need to await the download handler as the download handler is
    // a tokio green thread that doesn't requite awaiting as long as the
    // program is running and our app will keep running as long as the window
    // open
    let server_info = ServerInfo {
        alias: server.self_info.alias.clone(),
        fingerprint: server.self_info.fingerprint.clone(),
    };

    state.server = Some(server);
    println!("done starting share server, returning");
    Ok(server_info)
}

#[tauri::command]
pub async fn stop_sharing(app_state: AppState<'_>) -> Result<(), ()> {
    println!("locking app state: stop_sharing");
    let now = std::time::Instant::now();
    let mut state = app_state.lock().await;
    println!("locking at stop_sharing took took: {:?}", now.elapsed());
    let server = std::mem::take(&mut state.server);
    if let Some(server) = server {
        let alias = server.self_info.alias.clone();
        let model = server.self_info.device_model.clone();
        server.shutdown().await;
        // we unlock the mutex before calling forward to prevent dead lock
        drop(state);
        announce_and_discover(app_state.to_owned(), Some(alias), model)
            .await
            .unwrap();
    };
    Ok(())
}

#[tauri::command]
pub async fn setup_mock_sending_server(
    alias: Option<String>,
    model: Option<String>,
    app_state: AppState<'_>,
    app_handle: AppHandle,
) -> Result<(), ()> {
    println!("locking app state: setup_mock_sending_server");
    let now = std::time::Instant::now();
    let mut app_state = app_state.lock().await;
    println!(
        "locking at setup_mock_sending_server took took: {:?}",
        now.elapsed()
    );
    let device_type = match OsInfo::type_() {
        OsType::Android | OsType::IOS => Some(DeviceType::Mobile),
        OsType::Linux | OsType::Macos | OsType::Windows => Some(DeviceType::Desktop),
    };
    if let Some(_) = app_state.mock_sending_server {
        return Ok(());
    }
    let mut server = WebShareServer::setup(WebShareConfig {
        alias: alias.clone(),
        port: Some(
            option_env!("MOCK_SERVER_PORT")
                .get_or_insert("1567".into())
                .parse::<u16>()
                .unwrap(),
        ),
        model,
        device_type,
        fingerprint: Some(generate_fake_sha256()),
    })
    .await
    .unwrap();
    let public_dir = app_handle.path().public_dir().unwrap();
    let (_, _, _) = server
        .start_sharing(vec![public_dir.clone()])
        .await
        .unwrap();
    for addr in server.handle.local_addresses() {
        println!(
            "mock sending server, {} is running at: http://{addr} \n sharing the image directory: {}",
            alias.clone().unwrap_or("no_alias".into()),
            public_dir.display()
        );
    }
    // we need to keep server alive
    app_state.mock_sending_server = Some(server);
    Ok(())
}

#[tauri::command]
pub async fn shutdown(app_state: AppState<'_>) -> Result<(), ()> {
    println!("locking app state: shutdown");
    let now = std::time::Instant::now();
    let mut state = app_state.lock().await;
    println!("locking at shutdown took took: {:?}", now.elapsed());
    let server = std::mem::take(&mut state.server);
    if let Some(server) = server {
        server.shutdown().await;
    };
    let mock_server = std::mem::take(&mut state.mock_sending_server);
    if let Some(mock_server) = mock_server {
        mock_server.shutdown().await;
    }
    Ok(())
}
