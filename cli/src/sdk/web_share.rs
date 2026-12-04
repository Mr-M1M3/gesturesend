use super::file_collector;
use crate::app::{device_confirmed, stop_network};
use localsend::discovery::{DiscoveredDevice, DiscoveryHandle};
use localsend::http::server::start_with_port;
use localsend::http::server::v2::ServerEventV2;
use localsend::http::server::web::{
    WebConfig, WebDownloadConfig, WebDownloadEvent, WebMode as WebPage,
};
use localsend::http::server::{ServerConfigV2, ServerHandle};
use localsend::http::state::ClientInfo;
use localsend::model::discovery::{DeviceType, PROTOCOL_VERSION_V2, ProtocolType};
use localsend::model::transfer::FileContent;
use localsend::multicast::MulticastDevice;
use std::collections::HashMap;
use std::path::PathBuf;
use std::sync::Arc;
use std::time::Duration;
use tokio::sync::{mpsc, oneshot};

use crate::{
    app::{AppEvent, Network, spawn_staged_discovery, start_network_with_config},
    storage,
};
#[derive(Debug)]
pub struct WebShareConfig {
    pub alias: Option<String>,
    pub port: Option<u16>,
    pub model: Option<String>,
    pub device_type: Option<DeviceType>,
}

pub struct WebShareServer {
    pub handle: Arc<ServerHandle>,
    event_tx: mpsc::Sender<ServerEventV2>,
    pub stop_tx: oneshot::Sender<()>,
    pub storage: storage::Repository,
}

pub struct WebShareDiscovery {
    pub handle: Arc<DiscoveryHandle>,
    pub stop_tx: oneshot::Sender<()>,
}
/// Announce and start listening for other devices returns ([WebShareServer] [WebShareDiscovery] [MulticastDevice]).
/// It only spawns the server in background, and the events are not waited for. use returned
/// [WebShareServer] [WebShareDiscovery] to wait for events manually or let [start_sharing] handle the important events for you
pub async fn setup(
    config: WebShareConfig,
) -> anyhow::Result<(WebShareServer, WebShareDiscovery, MulticastDevice)> {
    let mut storage = storage::Repository::load_from_config()?;
    if let Some(port) = config.port {
        Arc::get_mut(&mut storage.identity).unwrap().port = port;
    }
    if let Some(alias) = config.alias {
        Arc::get_mut(&mut storage.identity).unwrap().alias = alias;
    }

    let (app_event_tx, _) = mpsc::channel::<AppEvent>(32);
    let (server_event_tx, server_event_rx) = mpsc::channel(16);
    let server_conf = ServerConfigV2 {
        event_tx: server_event_tx.clone(),
        pin: None,
        verify_checksums: true,
    };
    let web_conf = WebConfig {
        mode: WebPage::Disabled,
        ..Default::default()
    };
    let self_info = MulticastDevice {
        alias: storage.identity.alias.clone(),
        device_model: config.model,
        device_type: config.device_type,
        download: true,
        port: storage.identity.port,
        protocol: ProtocolType::Https,
        version: PROTOCOL_VERSION_V2.into(),
        fingerprint: storage.identity.fingerprint.clone(),
    };
    let Network {
        server,
        server_tx: _,
        server_rx: mut server_event_rx,
        server_stop_tx,
        discovery,
        discovery_rx: _,
        discovery_stop_tx,
    } = start_network_with_config(
        &storage.identity,
        Some(self_info.clone()),
        server_conf,
        true,
        web_conf,
        (server_event_tx.clone(), server_event_rx),
    )
    .await?;
    spawn_staged_discovery(
        discovery.clone(),
        app_event_tx.clone(),
        storage.paired.known_http_channels(),
        storage.identity.port,
    );
    let discovery_handle = discovery.clone();
    let fingerprint = storage.identity.fingerprint.clone();
    tokio::spawn(async move {
        while let Some(event) = server_event_rx.recv().await {
            match event {
                ServerEventV2::Register { ip, info } => {
                    device_confirmed(&discovery_handle, &fingerprint, ip.to_string(), info);
                }
                _ => {}
            }
        }
    });
    let web_server_handle = WebShareServer {
        handle: server,
        event_tx: server_event_tx,
        stop_tx: server_stop_tx,
        storage,
    };
    let web_discovery_handle = WebShareDiscovery {
        handle: discovery,
        stop_tx: discovery_stop_tx,
    };
    return Ok((web_server_handle, web_discovery_handle, self_info));
}

/// Starts sharing files recursively from paths provided
/// Returns a tuple which contains paths that couldn't be shared, total bytes of data that could be shared and a tokio join handle.
/// calling this function, spawns background tokio tasks that handles web requests to download files.
/// and that background task must be awaited/joined.
pub async fn start_sharing(
    paths: Vec<PathBuf>,
    server: &mut WebShareServer,
    self_info: &MulticastDevice,
) -> anyhow::Result<(HashMap<PathBuf, String>, u64, tokio::task::JoinHandle<()>)> {
    for path in &paths {
        anyhow::ensure!(
            path.is_file() || path.is_dir(),
            "Not a file or directory: {}",
            path.display()
        );
    }
    let (web_event_tx, mut web_event_rx) = mpsc::channel::<WebDownloadEvent>(16);
    let (sharable_files, not_readable_paths, sharable_paths, total_shared_bytes) =
        file_collector::collect_files(&paths);
    let web_config = WebConfig {
        mode: WebPage::Download(WebDownloadConfig {
            files: sharable_files,
            pin: None,
            event_tx: web_event_tx,
        }),
        ..Default::default()
    };
    let server_config = ServerConfigV2 {
        pin: None,
        verify_checksums: true,
        event_tx: server.event_tx.clone(),
    };
    let (new_server_stop_tx, new_server_stop_rx) = oneshot::channel::<()>();
    let server_stop_tx = std::mem::replace(&mut server.stop_tx, new_server_stop_tx);
    server_stop_tx.send(()).unwrap();
    let _ = tokio::time::timeout(Duration::from_secs(3), server.handle.wait_stopped()).await;

    let new_server_handle = start_with_port(
        server.storage.identity.port,
        Some(server.storage.identity.tls_config()),
        ClientInfo {
            alias: self_info.alias.clone(),
            device_model: self_info.device_model.clone(),
            device_type: self_info.device_type.clone(),
            token: self_info.fingerprint.clone(),
            version: PROTOCOL_VERSION_V2.into(),
        },
        None,
        Some(server_config),
        web_config,
        new_server_stop_rx,
    )
    .await?;
    server.handle = Arc::new(new_server_handle);
    // handle web events
    let download_handler = tokio::spawn(async move {
        while let Some(event) = web_event_rx.recv().await {
            match event {
                WebDownloadEvent::PrepareDownload {
                    ip,
                    user_agent,
                    decision_tx,
                    ..
                } => {
                    // For now every browser is accepted without asking.
                    let _ = decision_tx.send(true);
                    let agent = user_agent
                        .map(|agent| format!(" ({agent})"))
                        .unwrap_or_default();
                    println!("{ip}: {agent} -> opened the shared link.");
                }
                WebDownloadEvent::FileDownload {
                    session_id,
                    file_id,
                    file,
                    content_tx,
                } => {
                    let path = sharable_paths.get(&file_id);

                    let Some(path) = path else {
                        // Sharing ended: dropping the responder fails the download.
                        return;
                    };
                    let _ = content_tx.send(FileContent::Path(path.clone()));
                    println!("Web: {session_id} downloads {}", file.file_name)
                }
            }
        }
    });
    return Ok((not_readable_paths, total_shared_bytes, download_handler));
}

/// get a list of discovered devices that are sharing files via web.
pub fn discovered_download_servers(
    discovery: WebShareDiscovery,
) -> HashMap<String, DiscoveredDevice> {
    discovery
        .handle
        .devices()
        .iter()
        .filter_map(|d| {
            if d.device.download && d.verified {
                Some((d.device.fingerprint.clone(), d.device.clone()))
            } else {
                None
            }
        })
        .collect::<HashMap<String, DiscoveredDevice>>()
}

pub async fn shutdown(server: WebShareServer, discovery: WebShareDiscovery) {
    stop_network(
        &server.handle,
        Some(server.stop_tx),
        &discovery.handle,
        discovery.stop_tx,
    )
    .await;
}
