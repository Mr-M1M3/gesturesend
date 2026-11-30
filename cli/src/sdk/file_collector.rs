use std::{collections::HashMap, path::PathBuf};

use localsend::model::transfer::{FileDto, FileMetadata};
use uuid::Uuid;

use crate::app::sending::collect_path;

pub(super) fn collect_files(
    picked: &Vec<PathBuf>,
) -> (
    HashMap<String, FileDto>,
    HashMap<PathBuf, String>,
    HashMap<String, PathBuf>,
    u64,
) {
    let mut collected_files = HashMap::new();
    let mut unreadable_paths: HashMap<PathBuf, String> = HashMap::new();
    let mut paths = HashMap::new();
    let mut total_bytes = 0u64;
    for collected in picked.iter().flat_map(|path: &PathBuf| collect_path(path)) {
        let (path, file_name) = match collected {
            Ok(collected) => collected,
            Err((path, error_msg)) => {
                unreadable_paths.insert(path, error_msg);
                continue;
            }
        };
        let metadata = match std::fs::metadata(&path) {
            Ok(metadata) => {
                if metadata.is_file() {
                    metadata
                } else {
                    unreadable_paths.insert(path, "not a file".into());
                    continue;
                }
            }
            Err(err) => {
                unreadable_paths.insert(path, err.to_string());
                continue;
            }
        };
        let id = Uuid::new_v4().to_string();
        total_bytes += metadata.len();
        collected_files.insert(
            id.clone(),
            FileDto {
                id: id.clone(),
                file_name,
                size: metadata.len(),
                file_type: mime_guess::from_path(&path)
                    .first_or_octet_stream()
                    .to_string(),
                sha256: None,
                preview: None,
                metadata: FileMetadata::from_fs_metadata(&metadata),
            },
        );
        paths.insert(id, path);
    }
    (collected_files, unreadable_paths, paths, total_bytes)
}
