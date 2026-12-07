#[tauri::command]
pub async fn media_thumbnail(path: String) -> Result<tauri::ipc::Response, String> {
    tauri::async_runtime::spawn_blocking(move || {
        // try 1s in, then frame 0 (covers clips under 1s and audio cover art)
        for seek in [Some("1"), None] {
            let mut cmd = std::process::Command::new("ffmpeg");
            cmd.args(["-v", "error"]);
            if let Some(s) = seek {
                cmd.args(["-ss", s]);
            }
            cmd.args([
                "-i",
                &path,
                "-an",
                "-frames:v",
                "1",
                "-vf",
                "scale=320:-2",
                "-q:v",
                "5",
                "-f",
                "mjpeg",
                "-",
            ]);
            #[cfg(windows)]
            {
                use std::os::windows::process::CommandExt;
                cmd.creation_flags(0x08000000); // no console window
            }
            let out = cmd
                .output()
                .map_err(|e| format!("ffmpeg not available: {e}"))?;
            if out.status.success() && !out.stdout.is_empty() {
                return Ok(tauri::ipc::Response::new(out.stdout));
            }
        }
        Err("no thumbnail".to_string())
    })
    .await
    .map_err(|e| e.to_string())?
}
