# Changelog

## 0.6.1 (2026-12-19)

- Refresh stale episode counts from the batched airing query

## 0.6.0 (2026-12-14)

- Revise versioning information in README.md
- Link purchasable sources to a MangaMart store search
- Auto-cycle the home carousels every 7 seconds
- Chunk the library airing query past AniList's page cap
- Send a strict-origin referer on the trailer embed iframe
- Cap the Episodes Seen + at the latest aired episode

## 0.5.0 (2026-12-07)

- Update README with demo links for v0.1.0 and v0.5.0
- Update version information in README.md
- Add a library-scope info tooltip to the home schedule panel
- Use the accent token for active tabs in dark-family themes
- Phase 37: Add eight-theme color picker in settings
- Phase 36: Auto-complete watch status on the episodes-seen max
- Remove unterminated tags from synopsisText output
- Close the entity-decode sanitization gap in synopsisText
- Singularize episode counts on anime and library cards
- Phase 35: Fix card, trailer, and details page sizing
- Add clickable genre chips and rearrange detail page cards

## 0.4.0 (2026-12-06)

- Reapply "Use RELEASE_PAT for version bump pushes"
- Revert "Use RELEASE_PAT for version bump pushes"
- Use RELEASE_PAT for version bump pushes
- Fix stale app-data path in draft release body
- Replace release-please with dispatch-driven version bump workflow
- Phase 33: Add release schedule to home and detail pages
- Phase 32: Add trailer preview to detail page
- Phase 30: Add next-episode status to cards and detail page
- Rename bundle identifier to com.anitracker.app with data migration
- Fix Dependabot alerts: upgrade sqlx to 0.9 and rustls to 0.23.48
- Update SECURITY.md to remove outdated reference
- Fix CodeQL alerts: single-pass entity decode and workflow permissions
- Add security policy for vulnerability reporting
- Phase 29: Add tabbed details panel with cast and recommendations
- Bump minimatch from 11.0.9 to 11.0.10
- Bump cross-spawn from 7.0.6 to 7.1.2
- Phase 28: Add Upcoming section for unaired anime
- Phase 27: Replace AniList serial request queue with token bucket pacing
- Bump cookie from 0.18.2 to 0.18.3 in /src-tauri
