use reqwest;
use tauri::Url;
#[tauri::command]
pub async fn prepare_download(origin: String) -> String {
    let mut url = origin;
    if &url[(url.len() - 1)..] == "/" {
        url.push_str("api/localsend/v2/prepare-download")
    } else {
        url.push_str("/api/localsend/v2/prepare-download")
    }
    let url = Url::parse(url.as_str()).unwrap();
    let a = reqwest::Client::new()
        .post(url)
        .send()
        .await
        .unwrap()
        .text()
        .await
        .unwrap();
    return a;
}
