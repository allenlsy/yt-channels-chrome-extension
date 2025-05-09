# Project Requirements: yt-channels Chrome Extension

## Purpose
A Chrome extension for YouTube that only displays videos from channels you permit (whitelist). The whitelist is user-configurable and password protected.

## Core Features
- **Whitelist Filtering:** On any YouTube videos page, only videos from whitelisted channels are shown; others are hidden.
- **Configurable Whitelist:** Users can add or remove channel IDs/names via the extension’s settings page.
- **Password Protection:** Editing the whitelist requires entering a password.
- **Hide Shorts Option:** User can choose whether to completely hide the Shorts section on YouTube.
- **Sponsored Video Removal:** Automatically detect and remove sponsored/advertisement videos from YouTube pages.

## User Stories
- As a user, I want to only see videos from my approved (whitelisted) channels on YouTube.
- As a user, I want to manage my whitelist in a settings page.
- As a user, I want my whitelist to be protected so only I can edit it.

## Technical Components
- **Content Script:** Hides/removes non-whitelisted videos on YouTube pages.
- **Options Page:** UI for viewing and editing the whitelist (with password prompt).
- **Background Script:** Handles storage and authentication logic.
- **Manifest File:** Declares permissions, scripts, and extension metadata.
- **Chrome Storage:** Stores the whitelist and password securely.

## Stretch Goals (Optional)
- Export/import whitelist
- Password recovery/reset
- Sync whitelist across devices

---
Let me know if you want to add or clarify any requirements!
