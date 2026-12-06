# Security Policy

## Supported Versions

| Version        | Supported |
| -------------- | --------- |
| Latest release | Yes       |
| Older releases | No        |

AniTracker is a personal project with automated release-please tagging.
Security fixes land in the next release; older releases do not receive
backports.

## Reporting a Vulnerability

Use GitHub's private vulnerability reporting: go to the **Security** tab
of this repository and click **Report a vulnerability**. Please do not open
a public issue for security reports.

This is a hobby project, so no response-time SLA is promised, but reports
are acknowledged and triaged. Coordinated disclosure is appreciated: please
wait for a fix release before publishing details elsewhere.

## Scope

**In scope:**

- The app source in this repository and its published releases -- the
  Tauri shell, IPC commands, SQLite layer, and frontend.

**Out of scope:**

- AniList API outages or upstream AniList behavior.
- Vulnerabilities in Tauri, gtk, or other upstream dependencies themselves
  -- report those to the upstream project.
- The already-accepted findings listed in
  [SECURITY-AUDIT.md](../docs/SECURITY-AUDIT.md).
- Social engineering, phishing, or physical attacks.
- Missing hardening suggestions that are not demonstrable vulnerabilities.

## Safe Harbor

Good-faith security research is welcomed. Please avoid privacy violations,
data destruction, and any action that degrades the experience of other
users of the app.
