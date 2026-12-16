<img src="icons/icon128.png" width="64" align="right" alt="">

# Tab Renamer

English | [日本語](README.ja.md)

A Chrome extension (Manifest V3) that renames tabs to predefined names based on URL rules.

## Features

- Define the tab name to show for each URL pattern
- Match types: wildcard (`*`) / exact / prefix / contains / regex
- Placeholders in tab names: `{title}` (original title), `{host}`, `{path}`
  - e.g. `[PROD] {title}`
- **Regex replace in the title**: replace matches in the original title (e.g. strip " - Gmail"), with `$1` / `$<name>` back-references
- **URL capture groups**: in regex rules, use `$1` / `$<name>` in the tab name to pull parts of the URL
- Name the current tab on the spot from the popup
- Options page: add, edit, reorder, and enable/disable rules, test URLs, and import/export rules as JSON
- Keeps the name even when the page changes its own title, and follows URL changes without a reload (SPAs)
- Rules are stored in `chrome.storage.sync`, so they sync across devices signed in to the same account
- UI available in English and Japanese (follows the browser language)

## Installation

1. Clone this repository, or download it as a ZIP and extract it
2. Open `chrome://extensions` in Chrome
3. Turn on **Developer mode** (top right)
4. Click **Load unpacked** and select this folder

## Usage

- **Toolbar icon**: enter a new tab name, choose a scope (this page / this path and below / entire site), and save.
- **"All rules…" in the popup**: opens the options page. Rules are checked from top to bottom, and the first match is used.

### Pattern examples

| Match type | Pattern | Matches |
|---|---|---|
| Wildcard | `https://mail.google.com/*` | All Gmail pages |
| Wildcard | `*://*.example.com/*` | All subdomains of example.com |
| Prefix | `https://github.com/owner/repo` | Pages under that repository |
| Regex | `^https://github\.com/[^/]+/repo` | Any owner's repository named `repo` |

### Regex replace examples

| URL pattern | Find in title (regex) | Tab name / replacement | Result |
|---|---|---|---|
| `https://mail.google.com/*` | `\s*-\s*Gmail$` | *(empty)* | `Inbox (3) - me@example.com - Gmail` → `Inbox (3) - me@example.com` |
| `https://app.slack.com/*` | `^\((\d+)\)\s*(.*)$` | `$2 [$1]` | `(5) Slack` → `Slack [5]` |
| `^https://github\.com/([^/]+)/([^/]+)` *(Regex)* | *(empty)* | `$2 (@$1)` | `github.com/me/proj/...` → `proj (@me)` |

- Find patterns replace every match by default (`g`). Use `/pattern/flags` to choose flags, e.g. `/gmail/gi`.
- `$1`, `$<name>`, `$&` refer to the title match when a find pattern is set, otherwise to the URL match of a Regex rule. Write `$$` for a literal `$`.

## Notes

- Tabs that were already open before installing the extension pick up rules after one reload.
- Pages starting with `chrome://` and the Chrome Web Store can't be renamed, due to Chrome's restrictions.

## License

MIT
