use crate::commands::AppState;
use localsend_cli::sdk::{DeviceType, HttpChannel, ProtocolType, WebShareConfig, WebShareServer};
use serde::Serialize;
use std::net::SocketAddr;
use std::time::{SystemTime, UNIX_EPOCH};
use std::{collections::HashMap, path::PathBuf};
use tauri::{AppHandle, Emitter, Url};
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
    let mut state = app_state.lock().await;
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
    let app_state = app_state.lock().await;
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
#[tauri::command]
pub async fn start_sharing_files(
    app_state: AppState<'_>,
    paths: Vec<PathBuf>,
    app_handle: AppHandle,
) -> Result<Vec<SocketAddr>, ()> {
    let mut state = app_state.lock().await;
    let server = std::mem::take(&mut state.server);

    // we don't .unwrap() directly while calling start_sharing() because,
    // that would consume inner WebShareServer and because, we are not storing it,
    // it would create a temporary variable to pass that mutable ref
    // and after the call ends, that temporary variable gets dropped
    // which drops inner fields too. that's why WebShareServer::stoop_tx gets dropped
    // resulting in server_stop_rx to complete which ultimately stops the server amd the server stops listening
    let mut server = server.unwrap();
    let (not_sharable_paths, total_shared_bytes, _download_handler) =
        server.start_sharing(paths).await.unwrap();
    app_handle
        .emit(
            "started_sharing",
            StartedSharingEventPayload {
                not_sharable_paths,
                total_shared_bytes,
            },
        )
        .unwrap();
    // we don't need to await the download handler as the download handler is
    // a tokio green thread that doesn't requite awaiting as long as the
    // program is running and our app will keep running as long as the window
    // open
    let addrs = server.handle.local_addresses();
    state.server = Some(server);
    Ok(addrs)
}

#[tauri::command]
pub async fn setup_mock_sending_server(
    alias: Option<String>,
    model: Option<String>,
    app_state: AppState<'_>,
) -> Result<(), ()> {
    let device_type = match OsInfo::type_() {
        OsType::Android | OsType::IOS => Some(DeviceType::Mobile),
        OsType::Linux | OsType::Macos | OsType::Windows => Some(DeviceType::Desktop),
    };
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
    let (_, _, _) = server
        .start_sharing(vec![std::env::home_dir().map_or(
            PathBuf::from("."),
            |mut p| {
                p.push("Pictures");
                println!("{}", p.display());
                p
            },
        )])
        .await
        .unwrap();
    for addr in server.handle.local_addresses() {
        println!(
            "mock sending server, {} is running at: http://{addr} \n sharing the image directory: {}",
            alias.clone().unwrap_or("no_alias".into()),
            std::env::home_dir()
                .map_or(PathBuf::from("."), |mut p| {
                    p.push("Pictures");
                    p
                },)
                .display()
        );
    }
    // we need to keep server alive
    app_state.lock().await.mock_sending_server = Some(server);
    Ok(())
}
