# Braille Inspector MVP

## Summary
Braille Inspector MVP is a mobile-web-first app for accessibility inspection workflows. Users type text and get a `Grade 2 Braille` conversion as the primary result, with `Grade 1` shown underneath as reference.

Nothing is saved by default. A record is created only when the user clicks `Save`. Users can optionally attach a photo, mark `Match / Not Match`, save the record locally on the device, and export the current result as an image report.

## Current Scope
- `Grade 2 Braille` as the main output
- `Grade 1 Reference` as secondary output
- Optional photo attachment
- Optional `Match / Not Match`
- Local save with `IndexedDB`
- Saved history with collection metadata
- Image export for report-style download

## Tech Stack
- Vue
- TypeScript
- Vite
- IndexedDB
- Vitest

## Architecture
- Frontend-only free MVP
- No backend in v1
- Local persistence through `IndexedDB`
- Service/repository split kept in place for future expansion

## Project Status
Completed:
- Vue + TypeScript app scaffold
- Grade 2-first conversion UI
- Grade 1 reference output
- Optional photo upload
- Optional `Match / Not Match`
- Explicit local save flow
- Local history rendering
- Collection metadata support
- Export-to-image flow
- Automated tests passing
- Production build passing

## Notes
- The current Grade 2 conversion is an MVP-oriented rule set focused on common contractions and groupsigns.
- It does not yet cover the full Grade 2 standard.
- Attached photos are for inspection context and report export, not automatic Braille recognition.

## Commands
```bash
pnpm dev
pnpm test
pnpm build
```
