#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use tauri::Manager;
use tauri_plugin_dialog::DialogExt;

/// 저장할 위치를 물어보고 데이터를 파일로 쓴다. 취소하면 false.
#[tauri::command]
async fn save_file(app: tauri::AppHandle, name: String, text: String) -> Result<bool, String> {
    let picked = app
        .dialog()
        .file()
        .set_file_name(name)
        .add_filter("JSON", &["json"])
        .blocking_save_file();
    match picked {
        Some(file) => {
            let path = file.into_path().map_err(|e| e.to_string())?;
            std::fs::write(path, text).map_err(|e| e.to_string())?;
            Ok(true)
        }
        None => Ok(false),
    }
}

fn main() {
    tauri::Builder::default()
        // 두 번 실행하면 이미 열린 창을 보여 준다
        .plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| {
            if let Some(window) = app.get_webview_window("main") {
                let _ = window.unminimize();
                let _ = window.set_focus();
            }
        }))
        .plugin(tauri_plugin_dialog::init())
        // 원본 레시피 같은 바깥 링크는 기본 브라우저에서 연다
        .plugin(tauri_plugin_opener::init())
        .invoke_handler(tauri::generate_handler![save_file])
        .run(tauri::generate_context!())
        .expect("앱을 시작하지 못했습니다");
}
