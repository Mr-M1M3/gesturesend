use localsend_cli::sdk::{DiscoveryEvent, web_share::WebShare};
use std::path::PathBuf;
#[tokio::main]
async fn main() -> anyhow::Result<()> {
    let mut share = WebShare::spawn_server(vec![PathBuf::from(".")])
        .await
        .unwrap();
    share.local_addresses().iter().for_each(|addr| {
        println!("server spawned at: http://{}", addr);
    });
    share.listen().await;
    Ok(())
}
