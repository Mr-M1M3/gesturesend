use std::path::PathBuf;

use localsend_cli::sdk::web_share::WebShare;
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
