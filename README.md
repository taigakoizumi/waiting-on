# Waiting On

Never lose track of replies, approvals, or delegated tasks. **Waiting On** keeps everything you are waiting on in a single plain-Markdown note, counts how many days have elapsed, highlights due and overdue follow-ups, and copies a polite **one-tap follow-up message** tailored to your language and tone.

Completely **standalone** (no Daily Notes, Dataview, or Tasks plugins required), desktop & mobile friendly, and available in **5 languages**: **English**, **Simplified Chinese (简体中文)**, **German (Deutsch)**, **Russian (Русский)**, and **Japanese (日本語)**.

![Waiting On board](docs/screenshot.png)

---

## Features

- **Automatic urgency & elapsed-day tracking**: Items sort automatically by urgency (**Overdue** → **Follow up today** → **Upcoming** → **No date**) with elapsed waiting days and nudge counters at a glance.
- **One-tap polite follow-up messages**: Copy a ready-to-send message for Slack, email, or chat in **3 tones** (**Casual** / **Polite** / **Formal**) across all 5 languages — or define your own custom template (`{{person}}`, `{{item}}`, `{{days}}`, `{{since}}`).
- **Person filter & 1-on-1 batch copy**: Filter by `@Person` to see everything you are waiting on from one person, then click **Copy all for @Person** to copy a single bulleted follow-up message.
- **Fast one-tap actions with Undo**:
  - **Copy follow-up**: Copies a natural, Markdown-free follow-up message to your clipboard.
  - **Nudged (`+3d`)**: Increments the nudge counter, logs `last-nudge`, and shifts the follow-up date forward.
  - **Snooze (`+3d`)**: Pushes the follow-up date forward without changing the nudge count.
  - **Received**: Marks the item complete (`- [x]`), records `resolved`, and moves it cleanly under `## Resolved`.
  - **Undo (`Z`)**: Instantly reverts the last change while protecting against external edits.
- **Capture from any note**: Run **Track current line or selection** while editing any note to pre-fill the person, item text, and clickable `[[Source Note]]` backlink.
- **100% plain Markdown storage**: Everything lives in `Waiting On.md` (created automatically on first add, customizable in settings) — human-readable, editable by hand, and sync-friendly across devices.
- **Zero vault scanning & zero network calls**: Reads only your configured `Waiting On` note and never makes external requests.

---

## Plain Markdown format

Your data is stored as standard Markdown checklists in `Waiting On.md`:

```markdown
# Waiting On

## Active
- [ ] **@Alex** — Send **Q4 budget** feedback (since: 2026-12-03 · follow-up: 2026-12-07 · nudged: 1) [[Q4 Planning]]
- [ ] **@Sarah** — Confirm Friday venue booking (since: 2026-12-06 · follow-up: 2026-12-09) [[Team Offsite]]

## Resolved
- [x] **@Kenji** — Share signed invoice PDF (since: 2026-12-01 · resolved: 2026-12-06)
```

---

## Quick start

1. Install and enable **Waiting On** in **Settings → Community plugins**.
2. Click the **hourglass icon** in the ribbon (or run `Waiting On: Open board`).
3. Add an item with **Who**, **Waiting for**, and a **Follow-up date** (`+2d` / `+3d` / `+7d` or custom).
4. When a follow-up comes due, choose **Casual / Polite / Formal**, tap **Copy follow-up**, then **Nudged** or **Received**.

---

## Commands

| Command | Action |
| :--- | :--- |
| `Waiting On: Open board` | Open the Waiting On board |
| `Waiting On: Add item` | Open the board directly on the Add item form |
| `Waiting On: Track current line or selection` | Pre-fill a new waiting item from the active line or selection with a backlink to the current note |
| `Waiting On: Copy due follow-ups summary` | Copy a plain checklist of all due and overdue follow-ups |

---

## Support development

Waiting On is free and open source under the MIT License. If it saves you from awkward follow-ups and dropped balls, you can support ongoing maintenance here:

- [Buy Me a Coffee](https://buymeacoffee.com/taigakoizumi)

---

## 日本語概要

**Waiting On** は、相手からの返信・承認・依頼事項などの**「待ち項目」を標準Markdownノート1枚で管理し、経過日数・確認期限の把握から丁寧な確認メッセージの1タップコピーまで完結できる**軽量・モバイル対応のプラグインです（他プラグイン不要・単体完結）。

- **確認文を1タップコピー（カジュアル／丁寧／ビジネス）**：相手名と内容に合わせた自然な確認文を5言語で自動生成します（日本語の敬称「さん／様」やチーム名も自然に処理）。
- **人別フィルタ＆まとめてコピー**：特定の相手で絞り込み、複数件の確認文を1通にまとめてコピーできます。
- **リマインド済／延期／受領完了／元に戻す（`Z`）**：すべて `Waiting On.md` の標準チェックリストとして安全に保存され、任意のノートの選択行・現在行から `[[元ノート]]` リンク付きで登録するコマンドも備えています。

---

## License

[MIT](LICENSE)
