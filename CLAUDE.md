# Web App Links

Chrome extension plus a native helper for Omarchy. Read `docs/how-it-works.md` before changing the rules.

- This repo is public. Keep personal details out: `host/` uses `/home/YOUR_USER` for the home folder.
- Never remove or change `key` in `manifest.json`: the helper only accepts the ID that comes from it.
- Close a tab only after the helper replies `ok`.
- The helper must keep accepting only `https://` addresses and plain window classes.
- The live helper files are in `~/.local/bin`. `host/` holds copies: update both.
- Raise `version` in `manifest.json` for a change in behaviour, and remind the user to reload the extension.
- Check with `node --check background.js` and `python3 -m py_compile host/webapp-links-host`.
