use std::fs;
use std::path::Path;

/// Files larger than this are rejected to keep the editor responsive.
const MAX_FILE_BYTES: u64 = 50 * 1024 * 1024;

#[derive(serde::Serialize)]
struct LoadedFile {
    path: String,
    name: String,
    content: String,
}

fn load(path: &str) -> Result<LoadedFile, String> {
    let p = Path::new(path);
    let meta = fs::metadata(p).map_err(|e| format!("Cannot open {path}: {e}"))?;
    if meta.is_dir() {
        return Err(format!("{path} is a folder, not a file"));
    }
    if meta.len() > MAX_FILE_BYTES {
        return Err(format!("{path} is larger than 50 MB"));
    }
    let bytes = fs::read(p).map_err(|e| format!("Cannot read {path}: {e}"))?;
    // Treat a NUL byte in the first 8 KiB as a binary file, like git does.
    if bytes.iter().take(8192).any(|b| *b == 0) {
        return Err(format!("{path} looks like a binary file"));
    }
    let content = match String::from_utf8(bytes) {
        Ok(s) => s,
        Err(e) => String::from_utf8_lossy(e.as_bytes()).into_owned(),
    };
    let name = p
        .file_name()
        .map(|n| n.to_string_lossy().into_owned())
        .unwrap_or_else(|| path.to_string());
    Ok(LoadedFile { path: path.to_string(), name, content })
}

#[tauri::command]
fn read_text_file(path: String) -> Result<LoadedFile, String> {
    load(&path)
}

#[tauri::command]
fn write_text_file(path: String, content: String) -> Result<(), String> {
    fs::write(&path, content).map_err(|e| format!("Cannot write {path}: {e}"))
}

/// Files passed on the command line, e.g. `diff-checker a.txt b.txt`.
#[tauri::command]
fn cli_files() -> Vec<String> {
    std::env::args()
        .skip(1)
        .filter(|a| !a.starts_with('-') && Path::new(a).is_file())
        .take(2)
        .collect()
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_opener::init())
        .invoke_handler(tauri::generate_handler![read_text_file, write_text_file, cli_files])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
