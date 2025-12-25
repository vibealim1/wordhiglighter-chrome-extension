# Word Highlighter (MV3)

## Load in Chrome
1. Save this folder (word-highlighter-mv3/) somewhere on disk.
2. Open chrome://extensions
3. Enable **Developer mode**
4. Click **Load unpacked** and select the folder.

## Use
- Click the extension icon.
- Toggle Enabled / Whole-word match.
- Add words. The current page will re-highlight.

## Notes / Known limitations
- Content scripts cannot run on:
  - chrome:// pages
  - Chrome Web Store pages
  - Some restricted/internal pages
- Very large pages + huge word lists can be slow. Keep your list reasonably small.

## Customize (optional)
- Restrict where it runs:
  - In manifest.json, change matches/host_permissions from "<all_urls>" to specific sites.
- Change highlight colors:
  - Edit content/content.css variables.
