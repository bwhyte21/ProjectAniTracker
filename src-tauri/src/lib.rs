// Learn more about Tauri commands at https://tauri.app/develop/calling-rust/
mod db;
mod library;

use serde::Serialize;
use tauri::menu::{Menu, MenuItem};
use tauri::tray::{MouseButton, MouseButtonState, TrayIconEvent};
use tauri::Manager;
use tauri_plugin_log::{Target, TargetKind};

#[derive(Serialize)]
struct BuildInfo {
    version: String,
    git_commit: String,
    platform: String,
}

#[tauri::command]
fn get_build_info(app: tauri::AppHandle) -> BuildInfo {
    BuildInfo {
        version: app.package_info().version.to_string(),
        git_commit: env!("GIT_COMMIT").to_string(),
        platform: format!("{}/{}", std::env::consts::OS, std::env::consts::ARCH),
    }
}

#[tauri::command]
fn greet(name: &str) -> String {
    format!("Hello, {}! You've been greeted from Rust!", name)
}

// ADR-0010: one shared log file for TS and Rust errors, in the OS log
// directory (app_log_dir). The file name is given without extension; the
// plugin appends `.log`. Level Info keeps dependency debug noise from
// rotating real errors out.
fn log_plugin<R: tauri::Runtime>() -> tauri::plugin::TauriPlugin<R> {
    tauri_plugin_log::Builder::new()
        .level(log::LevelFilter::Info)
        .targets([Target::new(TargetKind::LogDir {
            file_name: Some("anitracker".into()),
        })])
        .build()
}

// ADR-0014: the bundle identifier is `com.anitracker.app`; installs from
// when it was `com.bryan.anitracker` get their data moved into the new
// directories on first launch. Old logs, webview caches, and localStorage
// are left behind.
const OLD_IDENTIFIER: &str = "com.bryan.anitracker";

// Tauri puts the identifier last in every path root (app_config_dir,
// app_data_dir), so the old directories are siblings of the new ones on
// every platform.
fn migrate_from_old_identifier(app: &tauri::AppHandle) {
    let config_dir = match app.path().app_config_dir() {
        Ok(dir) => dir,
        Err(e) => {
            log::warn!("failed to resolve the app-config directory, skipping migration: {e}");
            return;
        }
    };
    let data_dir = match app.path().app_data_dir() {
        Ok(dir) => dir,
        Err(e) => {
            log::warn!("failed to resolve the app-data directory, skipping migration: {e}");
            return;
        }
    };
    if let Err(e) = migrate_identifier_dirs(&config_dir, &data_dir) {
        log::warn!("failed to migrate data from the old identifier directories: {e}");
    }
}

fn migrate_identifier_dirs(
    config_dir: &std::path::Path,
    data_dir: &std::path::Path,
) -> std::io::Result<()> {
    let old_config = config_dir
        .parent()
        .map(|parent| parent.join(OLD_IDENTIFIER));
    if let Some(old_config) = old_config {
        // A new install that already created its own database wins; the
        // move is skipped so a re-run never clobbers newer data.
        if old_config.exists() && !config_dir.join(db::DB_FILE_NAME).exists() {
            migrate_dir_entries(&old_config, config_dir)?;
        }
    }
    let old_covers = data_dir
        .parent()
        .map(|parent| parent.join(OLD_IDENTIFIER).join("covers"));
    if let Some(old_covers) = old_covers {
        let new_covers = data_dir.join("covers");
        if old_covers.exists() && !new_covers.exists() {
            std::fs::create_dir_all(data_dir)?;
            std::fs::rename(&old_covers, &new_covers)?;
        }
    }
    Ok(())
}

// Moves every entry of `old_dir` into `new_dir`, skipping entries that
// already exist there, so an interrupted migration can be retried.
fn migrate_dir_entries(
    old_dir: &std::path::Path,
    new_dir: &std::path::Path,
) -> std::io::Result<()> {
    std::fs::create_dir_all(new_dir)?;
    for entry in std::fs::read_dir(old_dir)? {
        let entry = entry?;
        let target = new_dir.join(entry.file_name());
        if target.exists() {
            continue;
        }
        std::fs::rename(entry.path(), &target)?;
    }
    Ok(())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_opener::init())
        .plugin(log_plugin())
        .setup(|app| {
            // The app-owned pool (ADR-0012) connects before any command
            // can run; a chosen directory that fails to open falls back
            // to the default for the session.
            // ADR-0014: carry data from the old identifier's directories
            // across before the pool opens the (possibly moved) database.
            migrate_from_old_identifier(app.handle());
            let config_dir = app.path().app_config_dir()?;
            let state = tauri::async_runtime::block_on(db::init_db(&config_dir));

            // ADR-0014: rows saved before the rename store absolute cover
            // paths into the old app-data directory; repoint them at the
            // moved files. Runs on every boot and matches nothing once
            // rewritten, so it also repairs an install whose files were
            // already migrated.
            if let Ok(data_dir) = app.path().app_data_dir() {
                let old_covers = data_dir
                    .parent()
                    .map(|parent| parent.join(OLD_IDENTIFIER).join("covers"));
                if let Some(old_covers) = old_covers {
                    match tauri::async_runtime::block_on(db::migrate_legacy_cover_paths(
                        state.pool(),
                        &old_covers,
                        &data_dir.join("covers"),
                    )) {
                        Ok(0) => {}
                        Ok(n) => {
                            log::info!("repointed {n} cover paths to the new app-data directory")
                        }
                        Err(e) => log::warn!("{e}"),
                    }
                }
            }

            app.manage(state);

            // The tray icon itself comes from the `trayIcon` config; the
            // menu and click handlers are attached here. TrayIconEvent
            // (left click) is not emitted on Linux, but the context menu
            // still shows on right click there.
            if let Some(tray) = app.tray_by_id("main") {
                let quit = MenuItem::with_id(app, "quit", "Quit", true, None::<&str>)?;
                let menu = Menu::with_items(app, &[&quit])?;
                tray.set_menu(Some(menu))?;
                tray.on_menu_event(|app, event| {
                    if event.id() == "quit" {
                        app.exit(0);
                    }
                });
                tray.on_tray_icon_event(|tray, event| {
                    if let TrayIconEvent::Click {
                        button: MouseButton::Left,
                        button_state: MouseButtonState::Up,
                        ..
                    } = event
                    {
                        if let Some(window) = tray.app_handle().get_webview_window("main") {
                            let _ = window.show();
                            let _ = window.unminimize();
                            let _ = window.set_focus();
                        }
                    }
                });
            }
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            greet,
            get_build_info,
            library::save_anime,
            library::update_watch_status,
            library::update_episodes_seen,
            library::update_episode_count,
            library::delete_anime,
            library::get_library,
            library::get_library_by_status,
            db::get_db_location,
            db::set_db_location
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}

#[cfg(test)]
mod tests {
    use super::*;
    use tauri::Manager;

    // Proves the Phase 20 link the E2E suite cannot (it runs against mocked
    // IPC): a log record from the plugin's configured LogDir target lands
    // in anitracker.log under the app_log_dir. XDG_DATA_HOME is pointed at
    // a temp dir so the test never writes to the real user log directory.
    #[test]
    fn log_plugin_writes_error_records_to_the_app_log_dir() {
        let data_home =
            std::env::temp_dir().join(format!("anitracker-log-test-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&data_home);
        std::fs::create_dir_all(&data_home).unwrap();
        std::env::set_var("XDG_DATA_HOME", &data_home);

        let app = tauri::test::mock_builder()
            .plugin(log_plugin())
            .build(tauri::generate_context!())
            .unwrap();

        log::error!("log plugin test error line");

        let log_path = app.path().app_log_dir().unwrap().join("anitracker.log");
        let contents = std::fs::read_to_string(&log_path);

        std::env::remove_var("XDG_DATA_HOME");
        let _ = std::fs::remove_dir_all(&data_home);

        let contents = contents.unwrap();
        assert!(contents.contains("[ERROR]"));
        assert!(contents.contains("log plugin test error line"));
    }

    fn migration_test_dirs(name: &str) -> (std::path::PathBuf, std::path::PathBuf) {
        let base =
            std::env::temp_dir().join(format!("anitracker-migrate-{name}-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&base);
        let old = base.join(OLD_IDENTIFIER);
        let new = base.join("com.anitracker.app");
        std::fs::create_dir_all(&old).unwrap();
        (old, new)
    }

    #[test]
    fn migrate_moves_config_entries_and_covers() {
        let (old_config, new_config) = migration_test_dirs("full");
        let base = old_config.parent().unwrap().to_path_buf();
        std::fs::write(old_config.join(db::DB_FILE_NAME), b"db").unwrap();
        std::fs::write(old_config.join("db-location.json"), b"pointer").unwrap();
        let old_data = base.join("data").join(OLD_IDENTIFIER);
        let new_data = base.join("data").join("com.anitracker.app");
        std::fs::create_dir_all(old_data.join("covers")).unwrap();
        std::fs::write(old_data.join("covers").join("1.jpg"), b"cover").unwrap();

        migrate_identifier_dirs(&new_config, &new_data).unwrap();

        assert!(new_config.join(db::DB_FILE_NAME).exists());
        assert!(new_config.join("db-location.json").exists());
        assert!(!old_config.join(db::DB_FILE_NAME).exists());
        assert!(new_data.join("covers").join("1.jpg").exists());
        assert!(!old_data.join("covers").exists());
        let _ = std::fs::remove_dir_all(&base);
    }

    #[test]
    fn migrate_skips_when_new_install_already_has_a_database() {
        let (old_config, new_config) = migration_test_dirs("skip");
        let base = old_config.parent().unwrap().to_path_buf();
        std::fs::write(old_config.join(db::DB_FILE_NAME), b"old db").unwrap();
        std::fs::create_dir_all(&new_config).unwrap();
        std::fs::write(new_config.join(db::DB_FILE_NAME), b"new db").unwrap();

        migrate_identifier_dirs(&new_config, &base.join("data").join("com.anitracker.app"))
            .unwrap();

        assert!(old_config.join(db::DB_FILE_NAME).exists());
        assert_eq!(
            std::fs::read(new_config.join(db::DB_FILE_NAME)).unwrap(),
            b"new db"
        );
        let _ = std::fs::remove_dir_all(&base);
    }

    #[test]
    fn migrate_is_a_no_op_without_old_directories() {
        let (old_config, new_config) = migration_test_dirs("absent");
        let base = old_config.parent().unwrap().to_path_buf();
        std::fs::remove_dir_all(&old_config).unwrap();

        migrate_identifier_dirs(&new_config, &base.join("data").join("com.anitracker.app"))
            .unwrap();

        assert!(!new_config.exists());
        let _ = std::fs::remove_dir_all(&base);
    }

    #[test]
    fn migrate_can_be_retried_after_a_partial_move() {
        let (old_config, new_config) = migration_test_dirs("retry");
        std::fs::write(old_config.join(db::DB_FILE_NAME), b"db").unwrap();
        std::fs::write(old_config.join("db-location.json"), b"pointer").unwrap();
        std::fs::create_dir_all(&new_config).unwrap();
        // Simulate an earlier run that moved the pointer but crashed.
        std::fs::rename(
            old_config.join("db-location.json"),
            new_config.join("db-location.json"),
        )
        .unwrap();

        migrate_identifier_dirs(
            &new_config,
            &new_config
                .parent()
                .unwrap()
                .join("data")
                .join("com.anitracker.app"),
        )
        .unwrap();

        assert!(new_config.join(db::DB_FILE_NAME).exists());
        assert!(new_config.join("db-location.json").exists());
        let _ = std::fs::remove_dir_all(new_config.parent().unwrap());
    }
}
