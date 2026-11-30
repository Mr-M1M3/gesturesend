use super::file_collector;
use crate::app::stop_network;
use localsend::discovery::{DiscoveryEvent, DiscoveryHandle};
use localsend::http::server::{
    ServerConfigV2, ServerHandle,
    web::{WebConfig, WebDownloadConfig, WebDownloadEvent, WebMode as WebPage},
};
use localsend::model::transfer::FileContent;
use std::collections::HashMap;
use std::net::SocketAddr;
use std::{path::PathBuf, sync::Arc};
use tokio::sync::{mpsc, oneshot};

use crate::{
    app::{AppEvent, Network, spawn_staged_discovery, start_network_with_config},
    storage,
};
pub struct WebShare {
    server: Arc<ServerHandle>,
    server_stop_tx: oneshot::Sender<()>,
    pub app_event_rx: mpsc::Receiver<AppEvent>,
    discovery: Arc<DiscoveryHandle>,
    pub discovery_rx: mpsc::Receiver<DiscoveryEvent>,
    discovery_stop_tx: oneshot::Sender<()>,
    pub web_event_rx: mpsc::Receiver<WebDownloadEvent>,
    pub not_readable_paths: HashMap<PathBuf, String>,
    pub shared_paths: HashMap<String, PathBuf>,
    pub total_shared_size: u64,
}
impl WebShare {
    pub async fn spawn_server(sharable_paths: Vec<PathBuf>) -> anyhow::Result<WebShare> {
        for path in &sharable_paths {
            anyhow::ensure!(
                path.is_file() || path.is_dir(),
                "Not a file or directory: {}",
                path.display()
            );
        }
        let (files, not_readable_paths, paths, total_bytes) =
            file_collector::collect_files(&sharable_paths);

        let storage = storage::Repository::load_from_config()?;
        let (app_event_tx, app_event_rx) = mpsc::channel::<AppEvent>(32);
        let (server_event_tx, server_event_rx) = mpsc::channel(16);
        let (web_event_tx, web_event_rx) = tokio::sync::mpsc::channel::<WebDownloadEvent>(64);
        let server_conf = ServerConfigV2 {
            event_tx: server_event_tx.clone(),
            pin: None,
            verify_checksums: true,
        };
        let web_conf = WebConfig {
            mode: WebPage::Download(WebDownloadConfig {
                files,
                pin: None,
                event_tx: web_event_tx.clone(),
            }),
            ..Default::default()
        };
        let Network {
            server,
            server_stop_tx,
            server_tx: _,
            server_rx: _,
            discovery,
            discovery_rx,
            discovery_stop_tx,
        } = start_network_with_config(
            &storage.identity,
            server_conf,
            false,
            web_conf,
            (server_event_tx, server_event_rx),
        )
        .await?;
        spawn_staged_discovery(
            discovery.clone(),
            app_event_tx.clone(),
            storage.paired.known_http_channels(),
            storage.identity.port,
        );

        Ok(WebShare {
            server,
            discovery,
            discovery_stop_tx,
            server_stop_tx,
            app_event_rx,
            discovery_rx,
            web_event_rx,
            not_readable_paths,
            shared_paths: paths,
            total_shared_size: total_bytes,
        })
    }
    pub async fn listen(&mut self) {
        while let Some(event) = self.web_event_rx.recv().await {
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
                    println!("{ip} {agent} opened the shared link.");
                }
                WebDownloadEvent::FileDownload {
                    session_id,
                    file_id,
                    file,
                    content_tx,
                } => {
                    let path = self.shared_paths.get(&file_id);

                    let Some(path) = path else {
                        // Sharing ended: dropping the responder fails the download.
                        return;
                    };
                    let _ = content_tx.send(FileContent::Path(path.clone()));
                    println!("Web: {session_id} downloads {}", file.file_name)
                }
            }
        }
    }
    pub async fn stop(self) {
        stop_network(
            &self.server,
            Some(self.server_stop_tx),
            &self.discovery,
            self.discovery_stop_tx,
        )
        .await;
    }
    pub fn local_addresses(&self) -> Vec<SocketAddr> {
        self.server.local_addresses()
    }
}
