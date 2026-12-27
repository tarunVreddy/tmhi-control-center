# Changelog Notes

## Unreleased

- Removed the G4AR Docker Lab, its root research API, and its guides.

This project started as a cleaned copy of the earlier TMHI watchdog codebase.

The current scaffold keeps the backend behavior but resets project identity:

- Canonical backend package: `backend/src/tmhi_control_center/`
- Local Docker image: `tmhi-control-center:local`
- Local Compose service: `tmhi-control-center`
- Active GitHub Actions Docker Hub publish workflow
- No copied app icon assets
