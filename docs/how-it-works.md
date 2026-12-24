# How it works

```
Chrome tab -> background.js -> webapp-links-host -> omarchy-launch-webapp, or webapp-show
```

The extension closes a tab only after the helper has replied `{"ok": true}`, so a link is not lost if the helper is
missing.

## The three rules

**Same-site links.** When a tab is created, the extension looks at the window that opened it. If that is a web app
window and the address is on the same site, the link goes to a new web app window. `www.`, `m.` and `mobile.` are ignored
when comparing, and `ALIASES` treats `twitter.com` as `x.com` and `youtu.be` as `youtube.com`.

**Mail.** A Gmail or iCloud Mail page in a normal tab is loaded in the existing mail window, which is then shown.
Notification clicks arrive as a tab with no opener, which is why this can't use the first rule.

**GitHub.** Decided when the page is committed, because only then does Chrome say how it was opened, and redirects such
as `t.co` have finished. Only the types `link` and `start_page` (a link from another app) are moved.

## Messages to the helper

| Message | Effect |
|---|---|
| `{"url": "https://..."}` | Open as a new web app window |
| `{"show": "<window class>", "launch": "https://..."}` | Show that window, or launch the app |

## Adding a site

- **Same site, another domain:** add it to `ALIASES`.
- **An app that should always reuse its window:** add an entry to `MAIL_APPS`. Find `windowClass` with
  `hyprctl clients -j` while the app is open.

## Things learned the hard way

- `webNavigation.onCreatedNavigationTarget` never fires on x.com, so `tabs.onCreated` is used.
- A new tab often has no address yet, so `openedUrl()` waits up to half a second for it.
- Chrome forgets a tab's opener later on, so it is noted straight away in `cameFrom`.
- The `key` in `manifest.json` is a public key. It keeps the extension ID the same on every PC. Without it, the ID in
  `local.webapp_links.json` would no longer match.

## Testing

Syntax only: `node --check background.js`

For a real test without touching your own Chrome profile, start Chrome with a temporary profile and
`--remote-debugging-pipe`, then load the folder with the DevTools command `Extensions.loadUnpacked`. Branded Chrome
ignores `--load-extension`.

- `--headless=new` can't receive links from a second Chrome process. Use `--ozone-platform=headless` for that.
- Activate the test tab before clicking, because the opener is taken from the active tab.
