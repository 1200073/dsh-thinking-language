# Changelog

## 1.1.0 — 2026-12-28

Chinese-mode drift guard, informed by the `sparse_en_150` idea from [cot-lang-bench](https://github.com/higekibaka/cot-lang-bench) (MIT):

- Rewrote the Chinese system-prompt policy as a hard negative language lock: no English chain-of-thought outside code, identifiers, paths, URLs, quoted errors, protocol names and mathematical symbols; the rule explicitly continues after every tool call.
- Added an `agent/pre-step` hook for Chinese mode only. After tool results where the latest step contains at least 150 Latin letters and Latin/(Latin+CJK) ≥ 60%, it appends one short `<system-reminder>` Chinese anchor to that step's message batch. It never edits earlier messages, adds no model call, does not answer for the model, and skips a step that already contains the anchor.
- Free and English modes do not inject anchors. If reading the session fails, the step proceeds unchanged.
- Added `test/anchor.test.mjs` (10 tests: extraction, thresholds, aggregation, Chinese-only gating, duplicate prevention, read failure).
- Live-tested on DSH 0.3.0-rc.4: the new Chinese policy loaded after recomposition; anchors appeared as `source.kind="thinking-language"` user messages after English-heavy tool results; after restoring Free mode, an English-heavy tool output produced no new anchor. The anchor is still only a prompt-level reminder and does not guarantee the next thought will be Chinese.

## 1.0.0 — 2026-12-24

First public release.

- Added **Free / 中文 / English** thinking-language modes in the DSH composer.
- Added a portal menu with keyboard support, focus management, loading, read-error/retry, save-error and read-only states.
- Added live `systemPrompt` policy updates and per-profile persistence through DSH's `configEditor`.
- Added Chinese/English UI and plugin metadata, original icon, and bundle manifest.
- Verified on DSH 0.3.0-rc.4 (Windows 11 desktop): cold start, mode switches, prompt injection/withdrawal, new-session persistence, keyboard/focus paths, and a manual late-load focus test.
- Included an informal four-run observation in the README: the sample does not show a reliable token or speed advantage for either language; task step count and prompt compliance varied more.
