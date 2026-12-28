# DSH Thinking Language

<img src="icon.svg" width="72" align="right" alt="DSH Thinking Language icon">

**English** | [简体中文](README.zh-CN.md)

A small plugin for **DeepSeek Harness (DSH)** that lets you choose the language the model uses for its internal reasoning: **Free** (default), **Simplified Chinese**, or **English**. Switch it from a compact menu in the composer; the choice applies from the next model step and is remembered across sessions and restarts.

> **What “force” means here.** DSH 0.3.0-rc.4 has no reasoning-language request parameter, so this plugin adds a **system-prompt instruction**. It is not a provider-enforced setting: a model may ignore it or drift to another language. It also governs hidden reasoning only — the final answer keeps the language the user expects. See [Limitations and notes](#limitations-and-notes).
>
> **v1.1 Chinese-mode upgrade.** Chinese mode now adds a stricter reasoning-language lock and a sparse per-step anchor after English-heavy tool results (inspired by cot-lang-bench's `sparse_en_150`). It is still prompt-level, not decoding-level or a guarantee — see [Chinese-mode drift guard](#chinese-mode-drift-guard).

## Features

- **Three modes:** Free (default), 中文 (Simplified Chinese), English.
- **Chinese-mode drift guard (v1.1):** a hard negative lock in the prompt, plus at most one short Chinese reminder on the next step after a step whose tool results are mostly English. No history rewrite and no extra model call.
- **Free and English unchanged:** the anchor hook applies only in Chinese mode.
- **Always available:** a compact globe control in the composer's left tool row, after the memory toggle.
- **Live + persistent:** the next model step uses the new choice; the preference survives new sessions and DSH restarts.
- **No extra model calls, no network, no telemetry.**
- **Accessible menu:** arrow/Home/End navigation, Enter/Space selection, Esc/Tab handling with focus return, explicit loading/error/retry states, and associated labels for screen readers.
- **Localized:** client UI, menu, plugin metadata and README in Chinese and English.
- **No build step:** plain ESM for the Host and a small client module; DSH 0.3.0-rc.4 tested.

## Install

Tested on **DSH 0.3.0-rc.4** (desktop, Windows 11). Other versions are untested.

1. Clone this repository (or download and unpack its ZIP):

   ```bash
   git clone https://github.com/1200073/dsh-thinking-language.git
   ```

2. In DSH open **Plugins → Add plugin** and choose the cloned/unpacked directory.
3. Make sure **Thinking language** is enabled. Open a chat: the control appears in the composer's left tool row, after the memory control. The default mode is Free.

The package name is `@local/dsh-thinking-language`; it is a local bundle and is not published to npm. There is no build step.

### Development install (profile link)

If you work from a checkout and want to iterate on it, link it into a DSH profile instead of copying:

1. Add `"@local/dsh-thinking-language": "link:/absolute/path/to/dsh-thinking-language"` to the profile's `package.json` dependencies and add `@local/dsh-thinking-language` to `dsh.profile.bundles`.
2. Make `node_modules/@local/dsh-thinking-language` in the profile point at this checkout.
3. Keep `@deepseek-ai/schemastery` resolvable (it is declared in `dependencies` and `peerDependencies` and ships with DSH). Restart DSH or trigger a profile recomposition after source edits. Profile-link targets do not automatically reload on every file save.

If DSH's plugin installer fails while pnpm resolves existing Git dependencies, make sure `git` is on the PATH of the process running DSH (on Windows, install Git for Windows and restart DSH). That is a host-side setup issue, not specific to this plugin.

## Use

Click the globe control at the left of the composer:

| Mode | What it asks for |
|---|---|
| **Free** | No reasoning-language requirement. Initial free sessions add no section text. |
| **中文** | Simplified Chinese for internal reasoning, with the v1.1 hard lock and sparse anchor. |
| **English** | English for internal reasoning. |

- Selecting an option closes the menu and returns focus to the control. Mode changes take effect on the next model step, including a turn that is already running.
- The menu supports ↑ / ↓ / Home / End, Enter / Space, Esc and Tab. Esc or Tab closes the menu and returns focus to the control. A failed read shows a **Retry** item; a failed save keeps the menu open and shows the error.
- In Chinese DSH UI the control reads `思考 · 自由 / 中文 / English`; in English UI it reads `Thinking · Auto / 中文 / English`. In a narrow composer the `思考 ·` / `Thinking ·` prefix is hidden and only the globe, mode and chevron remain.
- **The setting is profile-global.** It is not per-session. If several sessions run concurrently, switching the mode affects the next model step of all of them.

## How it works

```
composer click
   │  GET/POST /api/thinking-language/mode   (same-origin route)
   ▼
Host plugin  Config.mode (volatile)  ── configEditor ──▶ profile patch (mode)
   │
   ├─ systemPrompt section: thinking-language:policy (order 650)
   │      Free → ""       中文 → hard Chinese lock       English → English instruction
   └─ agent/pre-step hook (中文 only)
          latest tool results mostly English? → append one short Chinese anchor
```

- **Host (`index.js`)** registers a dynamic `systemPrompt.section` called `thinking-language:policy`. In Free mode its `text()` returns an empty string, so an initial free request carries no extra section text. Switching modes emits DSH's normal system-prompt update message; switching back to Free emits its withdrawal notice. That static policy is a one-off system-prompt update; only the Chinese anchor hook below is per-step.
- **Chinese-mode anchor** — the plugin listens to DSH's `agent/pre-step` waterfall. In Chinese mode only, it reads the current agent session's latest events using `agent.session.readEvents()`, takes the `tool/result` texts after the most recent `assistant/message`, and appends **one** user-role `<system-reminder>` message to that step's message batch when the English washout test triggers. It never edits earlier messages, never rewrites history, and makes no extra model call. More detail under [Chinese-mode drift guard](#chinese-mode-drift-guard).
- **Client (`client.js`)** is loaded from the plugin's `./client` export and registers into `conversation.input.left` at order 46. It uses a portal menu anchored to the trigger and exposes `menuitemradio` items.
- **Persistence** uses the plugin's `Config.mode` volatile field. The menu calls the Host route; the Host saves through `configEditor.edit`. No DSH core files are changed.
- **Only hidden reasoning** is targeted; both instructions explicitly say not to change the final answer's language.

## Chinese-mode drift guard

v1.1.0 adds two Chinese-only layers, borrowing the `sparse_en_150` design from [cot-lang-bench](https://github.com/higekibaka/cot-lang-bench) (MIT). They are independent implementations in this plugin; the benchmark's code is not bundled.

1. **Hard negative lock.** The Chinese system-prompt policy explicitly forbids English chain-of-thought (`严禁使用英文思维链`), calls out common relapse points (outlines, formulas, code-path walkthroughs, logs, re-checking), tells the model to switch straight back if an English reasoning sentence appears, and allows code, command names, identifiers, paths, URLs, quoted errors, protocol names and mathematical symbols to remain as-is. It states that the rule applies to every turn, every step, and after every tool call.
2. **Sparse step anchor.** After a step whose tool results are mostly English, the next step receives **at most one** short Chinese reminder appended at the end of the current message batch. It does not rewrite history, so it does not invalidate the prefix cache by editing earlier messages.

The anchor triggers only when **all** of these are true:

- the live mode is 中文;
- within the current agent session, after the most recent `assistant/message`, at least one `tool/result` event exists;
- across those tool outputs, Latin letters ≥ **150** and `Latin / (Latin + Han characters)` ≥ **0.60** (the `sparse_en_150` two-signal test);
- this step's batch does not already contain the anchor marker.

When triggered, the message is recorded with `source.kind = "thinking-language"`, `source.form = "notice"`, and content wrapped in `<system-reminder>`. If the session read fails, the step proceeds unchanged. Free and English modes never run the anchor step. The anchor adds input tokens on triggered steps; it does not add a model call.

The benchmark reports that in 20-step agent runs static Chinese prompts could lose adherence after large English tool outputs, while this sparse per-step anchor raised retention (their reported numbers are 73.7–74.9% on DeepSeek and 96.2% on MiniMax). Those are **their** benchmark results, not an independent measurement of this plugin. Our own smoke check on DSH 0.3.0-rc.4 confirmed that the new policy loaded and that anchors were injected after English-heavy tool results; it also showed that the very next reasoning turn can still be mostly English. Treat this as drift mitigation, not a hard switch.

## Limitations and notes

- **Prompt-level, not hard enforcement.** In the v1.0 manual four-run sample, both Chinese-mode runs received the Chinese instruction, yet reasoning text was 75.1% Han characters in one run and 15.1% in the other (the second drifted to English after a few steps). The v1.1 hard lock and anchor are still only reminders: in our live smoke check the anchor fired yet the immediately following reasoning turn was still mostly English. Treat the mode as a stronger preference with drift mitigation, not a guarantee.
- **Anchors cost tokens when triggered.** Each anchor is one extra `<system-reminder>` message in the next request (about 100 tokens of the message, before prompt caching effects). Steps without English-heavy tool results add nothing. The anchor's effect on total tokens, latency, or accuracy has not been independently measured here.
- **The trigger is a character-count heuristic.** It intentionally counts Latin letters from all tool outputs in the latest step; code, logs, JSON, and English pages can trigger it, while a mostly-Chinese result with some English identifiers may not. The thresholds are constants in `index.js` (`SPARSE_ANCHOR_MIN_LATIN = 150`, `SPARSE_ANCHOR_MIN_RATIO = 0.6`).
- **No proven token or speed advantage.** A non-controlled sample of four similar stock-analysis tasks (2 Chinese, 1 English, 1 Free) produced total logged tokens of 0.894M, 1.461M, 2.233M and 2.533M in the same order as step counts (16, 22, 31, 33); the English run fell between the two Chinese runs. Each step replays the prior context (87–92% of the total was `cacheRead`), and the tasks varied widely in tool calls and files written. The plugin does not claim that Chinese saves tokens or that English is faster.
- **Not a per-session setting** (see above).
- **No screenshots/visual pixel QA in this release.** The UI was exercised through Windows UI Automation, accessibility-tree checks and session-log verification; the capture tool used during development could not capture the window, so themes were validated against DSH design tokens rather than screenshots. Manual testing was on Windows 11 with DSH 0.3.0-rc.4; other platforms/themes are unverified.
- Unit tests cover tool-result extraction, the `sparse_en_150` thresholds, aggregation, Chinese-only gating, duplicate prevention and read failure. There is no automated in-process DSH integration suite; the live check is manual.

## Privacy and safety

- No analytics, trackers, external HTTP calls, credentials, or extra model calls.
- In Chinese mode the Host reads the current agent's local session events (`readEvents`) to decide whether to add an anchor. That data stays local and is not sent anywhere except as the model input message described above.
- Reads and writes only the plugin's own mode via DSH's config service; the same-origin Host route exists only to serve the composer control.
- Removing the plugin removes the prompt section and the control. If a mode other than Free was saved, the profile patch may still contain a `mode` override for this plugin; delete it when uninstalling if desired.

## Repository layout

```
index.js                Host half: system prompt section, sparse anchor hook, mode route
client.js               Client half: composer menu
cordis.patch.yml        Bundle patch: inserts the plugin, default mode Free
locale/{en,zh}.json     Plugin-manager title and description
icon.svg                Original plugin icon
package.json            DSH bundle/client metadata
README.md               English documentation (this file)
README.zh-CN.md         Chinese documentation
CHANGELOG.md            Release notes
test/anchor.test.mjs    Unit tests for the Chinese anchor detector and handler
LICENSE                 MIT
```

## Credits

- The Chinese-mode sparse anchor idea and `sparse_en_150` naming follow [higekibaka/cot-lang-bench](https://github.com/higekibaka/cot-lang-bench) (MIT). This plugin uses its own implementation and a much smaller rule set; see that repository for the full research and its limitations.

## License

[MIT](LICENSE). Issues and pull requests are welcome at <https://github.com/1200073/dsh-thinking-language/issues>.
