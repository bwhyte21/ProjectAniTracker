use serde::Serialize;
use sqlx::sqlite::SqlitePool;
use sqlx::Row;
use tauri::{AppHandle, Manager};

use crate::db::DbState;

/// Formats an IPC error message and logs it (ADR-0010): every `map_err`
/// failure site funnels through here so the log file and the error string
/// returned to the frontend stay in sync.
pub(crate) fn logged_error(context: &str, e: impl std::fmt::Display) -> String {
    let message = format!("{context}: {e}");
    log::error!("{message}");
    message
}

/// Schema migrations carried over verbatim from the tauri-plugin-sql
/// list (ADR-0012); the app-owned pool runs them through sqlx's
/// `Migrator` at every boot.
pub fn migrations() -> Vec<sqlx::migrate::Migration> {
    vec![
        sqlx::migrate::Migration::new(
            1,
            "create tracked_anime table".into(),
            sqlx::migrate::MigrationType::Simple,
            sqlx::SqlStr::from_static(
                "CREATE TABLE tracked_anime (
            anilist_id INTEGER PRIMARY KEY,
            title TEXT NOT NULL,
            cover_image_path TEXT NOT NULL,
            episode_count INTEGER,
            season TEXT,
            year INTEGER,
            format TEXT,
            status TEXT NOT NULL,
            episodes_seen INTEGER NOT NULL DEFAULT 0,
            saved_at TEXT NOT NULL DEFAULT (datetime('now'))
        )",
            ),
            false,
        ),
        sqlx::migrate::Migration::new(
            2,
            "add updated_at column".into(),
            sqlx::migrate::MigrationType::Simple,
            // SQLite forbids expression defaults in ALTER TABLE ADD COLUMN, so
            // the column ships nullable and the backfill fills it: after the
            // migration every row is non-null, in the pre-upgrade saved_at
            // order (ADR-0011).
            sqlx::SqlStr::from_static(
                "ALTER TABLE tracked_anime ADD COLUMN updated_at TEXT;
            UPDATE tracked_anime SET updated_at = saved_at WHERE updated_at IS NULL;",
            ),
            false,
        ),
    ]
}

#[derive(Debug, Serialize)]
pub struct TrackedAnime {
    pub anilist_id: i64,
    pub title: String,
    pub cover_image_path: String,
    pub episode_count: Option<i64>,
    pub season: Option<String>,
    pub year: Option<i64>,
    pub format: Option<String>,
    pub status: String,
    pub episodes_seen: i64,
    pub saved_at: String,
    pub updated_at: String,
}

fn row_to_tracked_anime(row: &sqlx::sqlite::SqliteRow) -> TrackedAnime {
    TrackedAnime {
        anilist_id: row.get("anilist_id"),
        title: row.get("title"),
        cover_image_path: row.get("cover_image_path"),
        episode_count: row.get("episode_count"),
        season: row.get("season"),
        year: row.get("year"),
        format: row.get("format"),
        status: row.get("status"),
        episodes_seen: row.get("episodes_seen"),
        saved_at: row.get("saved_at"),
        updated_at: row.get("updated_at"),
    }
}

async fn db_pool(app: &AppHandle) -> Result<SqlitePool, String> {
    Ok(app.state::<DbState>().pool().clone())
}

// The five watch statuses mirrored from WATCH_STATUSES in
// src/lib/library/types.ts. IPC is a trust boundary, so the Rust side
// re-checks what the frontend's type system only promises.
const WATCH_STATUSES: [&str; 5] = [
    "currently-watching",
    "plan-to-watch",
    "completed",
    "paused",
    "dropped",
];

// Validation failures are logged without echoing the rejected input, so
// a compromised webview cannot plant arbitrary data in the log file.
fn validate_status(status: &str) -> Result<(), String> {
    if WATCH_STATUSES.contains(&status) {
        Ok(())
    } else {
        Err(logged_error(
            "invalid watch status",
            "expected one of the five tracked statuses",
        ))
    }
}

fn validate_anilist_id(anilist_id: i64) -> Result<(), String> {
    if anilist_id > 0 {
        Ok(())
    } else {
        Err(logged_error(
            "invalid anilist_id",
            "expected a positive AniList media id",
        ))
    }
}

fn validate_episode_count(episode_count: i64) -> Result<(), String> {
    if episode_count >= 0 {
        Ok(())
    } else {
        Err(logged_error(
            "invalid episode_count",
            "expected a non-negative episode count",
        ))
    }
}

fn validate_episodes_seen(episodes_seen: i64) -> Result<(), String> {
    if episodes_seen >= 0 {
        Ok(())
    } else {
        Err(logged_error(
            "invalid episodes_seen",
            "expected a non-negative episode count",
        ))
    }
}

// Cover images are fetched from a frontend-supplied URL, so it must be
// an https URL on an AniList CDN host before anything fetches it.
fn validate_cover_url(url: &str) -> Result<(), String> {
    let parsed = url::Url::parse(url).map_err(|e| logged_error("invalid cover image URL", e))?;
    let is_anilist_host = parsed
        .host_str()
        .is_some_and(|host| host == "anilist.co" || host.ends_with(".anilist.co"));
    if parsed.scheme() == "https" && is_anilist_host {
        Ok(())
    } else {
        Err(logged_error(
            "invalid cover image URL",
            "must be an https AniList CDN URL",
        ))
    }
}

async fn download_cover(app: &AppHandle, anilist_id: i64, url: &str) -> Result<String, String> {
    let covers_dir = app
        .path()
        .app_data_dir()
        .map_err(|e| logged_error("failed to resolve app-data directory", e))?
        .join("covers");
    std::fs::create_dir_all(&covers_dir)
        .map_err(|e| logged_error("failed to create covers directory", e))?;

    let url_path = url.split(['?', '#']).next().unwrap_or(url);
    let extension = std::path::Path::new(url_path)
        .extension()
        .and_then(|e| e.to_str())
        .unwrap_or("jpg");
    let file_path = covers_dir.join(format!("{anilist_id}.{extension}"));

    let response = reqwest::get(url)
        .await
        .and_then(|r| r.error_for_status())
        .map_err(|e| logged_error("failed to download cover image", e))?;
    let bytes = response
        .bytes()
        .await
        .map_err(|e| logged_error("failed to read cover image", e))?;

    std::fs::write(&file_path, &bytes)
        .map_err(|e| logged_error("failed to write cover image", e))?;
    Ok(file_path.to_string_lossy().into_owned())
}

#[tauri::command]
#[allow(clippy::too_many_arguments)]
pub async fn save_anime(
    app: AppHandle,
    anilist_id: i64,
    title: String,
    cover_image_url: String,
    episode_count: Option<i64>,
    season: Option<String>,
    year: Option<i64>,
    format: Option<String>,
    status: String,
    episodes_seen: Option<i64>,
) -> Result<String, String> {
    validate_anilist_id(anilist_id)?;
    validate_status(&status)?;
    validate_episodes_seen(episodes_seen.unwrap_or(0))?;
    validate_cover_url(&cover_image_url)?;

    let cover_image_path = download_cover(&app, anilist_id, &cover_image_url).await?;

    let pool = db_pool(&app).await?;
    sqlx::query(
        "INSERT INTO tracked_anime
            (anilist_id, title, cover_image_path, episode_count, season, year, format, status, episodes_seen, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))",
    )
    .bind(anilist_id)
    .bind(&title)
    .bind(&cover_image_path)
    .bind(episode_count)
    .bind(season)
    .bind(year)
    .bind(format)
    .bind(&status)
    .bind(episodes_seen.unwrap_or(0))
    .execute(&pool)
    .await
    .map_err(|e| logged_error("failed to save anime", e))?;

    Ok(cover_image_path)
}

#[tauri::command]
pub async fn update_watch_status(
    app: AppHandle,
    anilist_id: i64,
    status: String,
) -> Result<(), String> {
    validate_anilist_id(anilist_id)?;
    validate_status(&status)?;
    let pool = db_pool(&app).await?;
    let result = sqlx::query(
        "UPDATE tracked_anime SET status = ?, updated_at = datetime('now') WHERE anilist_id = ?",
    )
    .bind(&status)
    .bind(anilist_id)
    .execute(&pool)
    .await
    .map_err(|e| logged_error("failed to update watch status", e))?;

    if result.rows_affected() == 0 {
        return Err(format!("no tracked anime with anilist_id {anilist_id}"));
    }
    Ok(())
}

#[tauri::command]
pub async fn update_episodes_seen(
    app: AppHandle,
    anilist_id: i64,
    episodes_seen: i64,
) -> Result<(), String> {
    validate_anilist_id(anilist_id)?;
    validate_episodes_seen(episodes_seen)?;
    let pool = db_pool(&app).await?;
    let result =
        sqlx::query("UPDATE tracked_anime SET episodes_seen = ?, updated_at = datetime('now') WHERE anilist_id = ?")
        .bind(episodes_seen)
        .bind(anilist_id)
        .execute(&pool)
        .await
        .map_err(|e| logged_error("failed to update episodes seen", e))?;

    if result.rows_affected() == 0 {
        return Err(format!("no tracked anime with anilist_id {anilist_id}"));
    }
    Ok(())
}

// A background metadata refresh, not a user mutation: the update
// deliberately skips updated_at so it never reshuffles the Phase 23
// recency ordering (ADR-0011).
async fn set_episode_count(
    pool: &SqlitePool,
    anilist_id: i64,
    episode_count: i64,
) -> Result<(), String> {
    let result = sqlx::query("UPDATE tracked_anime SET episode_count = ? WHERE anilist_id = ?")
        .bind(episode_count)
        .bind(anilist_id)
        .execute(pool)
        .await
        .map_err(|e| logged_error("failed to update episode count", e))?;

    if result.rows_affected() == 0 {
        return Err(format!("no tracked anime with anilist_id {anilist_id}"));
    }
    Ok(())
}

#[tauri::command]
pub async fn update_episode_count(
    app: AppHandle,
    anilist_id: i64,
    episode_count: i64,
) -> Result<(), String> {
    validate_anilist_id(anilist_id)?;
    validate_episode_count(episode_count)?;
    let pool = db_pool(&app).await?;
    set_episode_count(&pool, anilist_id, episode_count).await
}

#[tauri::command]
pub async fn delete_anime(app: AppHandle, anilist_id: i64) -> Result<(), String> {
    validate_anilist_id(anilist_id)?;
    let pool = db_pool(&app).await?;

    let cover_image_path: Option<String> =
        sqlx::query("SELECT cover_image_path FROM tracked_anime WHERE anilist_id = ?")
            .bind(anilist_id)
            .fetch_optional(&pool)
            .await
            .map_err(|e| logged_error("failed to look up anime", e))?
            .map(|row| row.get("cover_image_path"));

    let result = sqlx::query("DELETE FROM tracked_anime WHERE anilist_id = ?")
        .bind(anilist_id)
        .execute(&pool)
        .await
        .map_err(|e| logged_error("failed to delete anime", e))?;

    if result.rows_affected() == 0 {
        return Err(format!("no tracked anime with anilist_id {anilist_id}"));
    }
    if let Some(path) = cover_image_path {
        let _ = std::fs::remove_file(path);
    }
    Ok(())
}

#[tauri::command]
pub async fn get_library(app: AppHandle) -> Result<Vec<TrackedAnime>, String> {
    let pool = db_pool(&app).await?;
    let rows = sqlx::query("SELECT * FROM tracked_anime ORDER BY updated_at DESC, anilist_id DESC")
        .fetch_all(&pool)
        .await
        .map_err(|e| logged_error("failed to load library", e))?;

    Ok(rows.iter().map(row_to_tracked_anime).collect())
}

#[tauri::command]
pub async fn get_library_by_status(
    app: AppHandle,
    status: String,
) -> Result<Vec<TrackedAnime>, String> {
    validate_status(&status)?;
    let pool = db_pool(&app).await?;
    let rows = sqlx::query(
        "SELECT * FROM tracked_anime WHERE status = ? ORDER BY updated_at DESC, anilist_id DESC",
    )
    .bind(&status)
    .fetch_all(&pool)
    .await
    .map_err(|e| logged_error("failed to load library", e))?;

    Ok(rows.iter().map(row_to_tracked_anime).collect())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn validate_cover_url_accepts_only_https_anilist_hosts() {
        assert!(validate_cover_url(
            "https://s4.anilist.co/file/anilistcdn/media/anime/cover/large/bx1-abc.jpg"
        )
        .is_ok());
        assert!(validate_cover_url("https://anilist.co/cover.jpg").is_ok());
        // Plain http, a non-AniList host, and a URL whose host merely
        // mentions anilist.co are all rejected.
        assert!(validate_cover_url("http://s4.anilist.co/file/cover.jpg").is_err());
        assert!(validate_cover_url("https://evil.example/cover.jpg").is_err());
        assert!(validate_cover_url("https://evil.example/anilist.co/cover.jpg").is_err());
        assert!(validate_cover_url("https://anilist.co.evil.example/cover.jpg").is_err());
        assert!(validate_cover_url("not a url").is_err());
        assert!(validate_cover_url("file:///etc/passwd").is_err());
    }

    #[test]
    fn validate_status_accepts_only_the_tracked_statuses() {
        for status in WATCH_STATUSES {
            assert!(validate_status(status).is_ok());
        }
        assert!(validate_status("watching").is_err());
        assert!(validate_status("").is_err());
    }

    #[test]
    fn validate_anilist_id_requires_a_positive_id() {
        assert!(validate_anilist_id(1).is_ok());
        assert!(validate_anilist_id(0).is_err());
        assert!(validate_anilist_id(-1).is_err());
    }

    #[test]
    fn validate_episode_count_rejects_negative_counts() {
        assert!(validate_episode_count(0).is_ok());
        assert!(validate_episode_count(12).is_ok());
        assert!(validate_episode_count(-1).is_err());
    }

    #[test]
    fn validate_episodes_seen_rejects_negative_counts() {
        assert!(validate_episodes_seen(0).is_ok());
        assert!(validate_episodes_seen(12).is_ok());
        assert!(validate_episodes_seen(-1).is_err());
    }

    #[tokio::test]
    async fn migration_creates_tracked_anime_table() {
        let pool = sqlx::SqlitePool::connect("sqlite::memory:").await.unwrap();

        for migration in migrations() {
            sqlx::raw_sql(migration.sql).execute(&pool).await.unwrap();
        }

        let columns: Vec<String> = sqlx::query("PRAGMA table_info(tracked_anime)")
            .fetch_all(&pool)
            .await
            .unwrap()
            .iter()
            .map(|row| row.get::<String, _>("name"))
            .collect();
        assert_eq!(
            columns,
            vec![
                "anilist_id",
                "title",
                "cover_image_path",
                "episode_count",
                "season",
                "year",
                "format",
                "status",
                "episodes_seen",
                "saved_at",
                "updated_at",
            ]
        );

        sqlx::query(
            "INSERT INTO tracked_anime
                (anilist_id, title, cover_image_path, episode_count, season, year, format, status, episodes_seen, updated_at)
             VALUES (1, 'Cowboy Bebop', '/covers/1.jpg', 26, 'FALL', 1998, 'TV', 'watching', 5, datetime('now'))",
        )
        .execute(&pool)
        .await
        .unwrap();

        let row = sqlx::query("SELECT * FROM tracked_anime WHERE anilist_id = 1")
            .fetch_one(&pool)
            .await
            .unwrap();
        let anime = row_to_tracked_anime(&row);
        assert_eq!(anime.title, "Cowboy Bebop");
        assert_eq!(anime.cover_image_path, "/covers/1.jpg");
        assert_eq!(anime.episode_count, Some(26));
        assert_eq!(anime.season, Some("FALL".to_string()));
        assert_eq!(anime.year, Some(1998));
        assert_eq!(anime.format, Some("TV".to_string()));
        assert_eq!(anime.status, "watching");
        assert_eq!(anime.episodes_seen, 5);
        assert!(!anime.saved_at.is_empty());
        assert!(!anime.updated_at.is_empty());
    }

    #[tokio::test]
    async fn migration_v2_backfills_updated_at_from_saved_at() {
        let pool = sqlx::SqlitePool::connect("sqlite::memory:").await.unwrap();

        let migrations = migrations();
        sqlx::raw_sql(migrations[0].sql.clone())
            .execute(&pool)
            .await
            .unwrap();
        sqlx::query(
            "INSERT INTO tracked_anime (anilist_id, title, cover_image_path, status, saved_at)
             VALUES (1, 'Older', '/covers/1.jpg', 'watching', '2024-01-01 00:00:00'),
                    (2, 'Newer', '/covers/2.jpg', 'watching', '2024-06-01 00:00:00')",
        )
        .execute(&pool)
        .await
        .unwrap();
        sqlx::raw_sql(migrations[1].sql.clone())
            .execute(&pool)
            .await
            .unwrap();

        let columns: Vec<String> = sqlx::query("PRAGMA table_info(tracked_anime)")
            .fetch_all(&pool)
            .await
            .unwrap()
            .iter()
            .map(|row| row.get::<String, _>("name"))
            .collect();
        assert!(columns.contains(&"updated_at".to_string()));

        // The backfill copies saved_at, so the pre-upgrade Library order is
        // preserved exactly.
        let rows =
            sqlx::query("SELECT * FROM tracked_anime ORDER BY updated_at DESC, anilist_id DESC")
                .fetch_all(&pool)
                .await
                .unwrap();
        let order: Vec<i64> = rows
            .iter()
            .map(|row| row.get::<i64, _>("anilist_id"))
            .collect();
        assert_eq!(order, vec![2, 1]);
        for row in &rows {
            assert_eq!(
                row.get::<String, _>("saved_at"),
                row.get::<String, _>("updated_at")
            );
        }
    }

    #[tokio::test]
    async fn update_episode_count_refreshes_the_snapshot_without_touching_recency() {
        let pool = sqlx::SqlitePool::connect("sqlite::memory:").await.unwrap();

        for migration in migrations() {
            sqlx::raw_sql(migration.sql).execute(&pool).await.unwrap();
        }

        // A finished show saved while its count was TBA (Phase 43): the
        // snapshot is null while episodes_seen already sits at 10.
        sqlx::query(
            "INSERT INTO tracked_anime
                (anilist_id, title, cover_image_path, episode_count, status, episodes_seen, saved_at, updated_at)
             VALUES (1, 'Finished Show', '/covers/1.jpg', NULL, 'completed', 10, '2024-01-01 00:00:00', '2024-01-01 00:00:00')",
        )
        .execute(&pool)
        .await
        .unwrap();

        set_episode_count(&pool, 1, 12).await.unwrap();

        let row = sqlx::query("SELECT * FROM tracked_anime WHERE anilist_id = 1")
            .fetch_one(&pool)
            .await
            .unwrap();
        let anime = row_to_tracked_anime(&row);
        assert_eq!(anime.episode_count, Some(12));
        assert_eq!(anime.episodes_seen, 10);
        assert_eq!(anime.updated_at, "2024-01-01 00:00:00");

        // A refresh for an untracked id is an error, not a silent no-op.
        assert!(set_episode_count(&pool, 999, 12).await.is_err());
    }

    #[tokio::test]
    async fn mutations_bump_updated_at_and_reorder_the_library() {
        let pool = sqlx::SqlitePool::connect("sqlite::memory:").await.unwrap();

        for migration in migrations() {
            sqlx::raw_sql(migration.sql).execute(&pool).await.unwrap();
        }

        sqlx::query(
            "INSERT INTO tracked_anime
                (anilist_id, title, cover_image_path, status, episodes_seen, saved_at, updated_at)
             VALUES (1, 'Older', '/covers/1.jpg', 'watching', 3, '2024-01-01 00:00:00', '2024-01-01 00:00:00'),
                    (2, 'Newer', '/covers/2.jpg', 'watching', 1, '2024-06-01 00:00:00', '2024-06-01 00:00:00')",
        )
        .execute(&pool)
        .await
        .unwrap();

        // An episodes-seen bump on the older row moves it to the top.
        sqlx::query("UPDATE tracked_anime SET episodes_seen = ?, updated_at = datetime('now') WHERE anilist_id = ?")
            .bind(4)
            .bind(1)
            .execute(&pool)
            .await
            .unwrap();
        let order: Vec<i64> =
            sqlx::query("SELECT * FROM tracked_anime ORDER BY updated_at DESC, anilist_id DESC")
                .fetch_all(&pool)
                .await
                .unwrap()
                .iter()
                .map(|row| row.get::<i64, _>("anilist_id"))
                .collect();
        assert_eq!(order, vec![1, 2]);

        // A status bump on the other row moves it back to the top.
        sqlx::query("UPDATE tracked_anime SET status = ?, updated_at = datetime('now') WHERE anilist_id = ?")
            .bind("completed")
            .bind(2)
            .execute(&pool)
            .await
            .unwrap();
        let order: Vec<i64> =
            sqlx::query("SELECT * FROM tracked_anime ORDER BY updated_at DESC, anilist_id DESC")
                .fetch_all(&pool)
                .await
                .unwrap()
                .iter()
                .map(|row| row.get::<i64, _>("anilist_id"))
                .collect();
        assert_eq!(order, vec![2, 1]);
    }
}
