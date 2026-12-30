# Changelog

All notable changes to `@vedika-io/react` are recorded here.

## Unreleased

## 1.3.0 - 2026-12-30

`show` on a live call and `downloadFile()` need `@vedika-io/sdk` 4.4.0 or newer.

### Added
- A live voice call for React web pages: the `<VoiceCall>` component, the `useVoiceCall()` hook and `createVoiceCallController()` for the same without React. Start, end, mute, a typed question, a photo, the sound level, the call's state, the words of both sides as they are spoken, the charts and cards the AI draws (`shown`, `onShown`), a word when the call's time is nearly up (`ending`, `onEnding`) and errors in plain words.
- `model: 'pro-ultra-max'` on a question has the stronger of the two models answer it.
- `thinking: { type: 'disabled' }` on a question answers without thinking first, and `effort` also takes `'xhigh'`.

### Changed
- `files` holds finished files, `{ format: 'file', id, title, mimeType?, sizeBytes? }`, to fetch with `downloadFile(file.id)`, whatever `show` says (types of `@vedika-io/sdk` 4.4.0). The `excel` and `word` content your app used to build a file from is no longer sent.
- The guide and the help text name the two models, Vedika Pro Ultra and Vedika Pro Ultra Max, chosen with `model`. `speed` belongs to retired levels: older code keeps working, and Vedika Pro Ultra answers it, at its price.

## 1.2.0 - 2026-12-25

Files, charts, your own tools and memory need `@vedika-io/sdk` 4.3.0 or newer.

### Added

- `ask()`, `stream()` and `reply()` take `{ idempotencyKey }`, your own retry key, as a second argument. `toolChoice`, the model API's own tool types and a PDF by link go on the question as written.
- `useAskVedikaStream()` and `createAskStreamController()` also hand back `files`.
- The computer and browser toolsets go in `tools` with no `name`, and each of their calls in `toolCalls` carries `toolsetName`.
- `useAskVedikaStream()` and `createAskStreamController()` hand back what comes beside the words of an answer: `toolCalls`, `charts`, `cards`, `answerLimited`, `webSearch` and `thinkingSummary`.
- Both ask hooks take `attachments`, `show`, `tools`, `toolTurnId`, `toolResults` and `memoryUserId` on the question, and `reply()` no longer sends the files or tool results of the earlier turn again.

### Fixed

- `VedikaProvider` no longer documents `'en'` as the default language. With `@vedika-io/sdk` 4.3.0 or newer, a question with no `language` set is sent without one. Leave it out and the answer comes in the question's own language.

## 1.1.1 - 2026-12-21

### Fixed
- `useAskVedikaStream()` and `createAskStreamController()` showed the sentences of a growing answer with no space between them.

## 1.1.0 - 2026-12-16

Needs `@vedika-io/sdk` 4.0.0 or newer.

### Added
- `useAskVedikaStream()` returns `askUser` (the model's question to the user), `reply(picks)` to answer it, and `conversationId`.
- `createAskStreamController()`, the same stream as plain state for React Native stores.
- `usePalmReading()` reads one palm photo or both hands.
- Photos can be sent with a question (`images`, with `speed: 'pro-ultra'`).

### Fixed
- `abort()` now cancels the request; before, it only stopped updating the screen.

## 1.0.2 - 2026-10-14

### Added
- Room scan, exported from the package root: the `useRoomScan` hook, which drives a WebView scan page and uploads the finished capture, and `createRoomScanController`, `parseRoomScanMessage`, `resolveMergeScript`, `rejectMergeScript` and `ROOM_SCAN_BRIDGE_SCHEMA` for apps that wire the bridge themselves. The types `UseRoomScan`, `UseRoomScanOptions`, `RoomScanController`, `RoomScanControllerOptions`, `RoomScanSnapshot`, `RoomScanPhase`, `RoomScanMessage`, `RoomScanCapture` and `RoomScanApiClient` are exported too. The code was already in the repository but was not exported, so 1.0.1 did not ship it.
- A `test` script that builds the package and runs the tests in `tests/`.

### Changed
- README: documents the room scan, and the note about error fields now names `@vedika-io/sdk` 3.1.2, the release that carries them (3.1.1 was never published).

## 1.0.1

Earlier release; no changelog was kept.
