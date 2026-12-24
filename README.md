# Web App Links

A small Chrome extension for [Omarchy](https://omarchy.org) that keeps web apps in their own windows.

Omarchy can open a site as a web app, in a window without tabs. Chrome normally breaks out of that: a link opened "in a
new tab" lands in a regular browser window. This extension sends it back to a web app window.

## What it does

| You open | What happens |
|---|---|
| A link to the same site, from a web app window | Opens as another web app window |
| A Gmail or iCloud Mail page, for example by clicking a notification | Opens in the mail app's window, launching or unhiding it if needed |
| A link to GitHub, from Chrome or another app | Opens as a web app window |

These stay in Chrome:

- links from a web app to a different site (except GitHub)
- GitHub addresses you type, bookmarks and restored tabs
- links followed from a GitHub page already in Chrome
- GitHub's sign-in and app-install pages
- everything in incognito windows

## Install

Needs Omarchy, Google Chrome, Python 3 and `jq`.

1. Get the code:

   ```sh
   git clone https://github.com/Dylan-KA/webapp-links.git ~/src/webapp-links
   cd ~/src/webapp-links
   ```

2. Install the helper programs, which open the windows:

   ```sh
   install -Dm755 -t ~/.local/bin host/webapp-links-host host/webapp-show
   mkdir -p ~/.config/google-chrome/NativeMessagingHosts
   sed "s#/home/YOUR_USER#$HOME#" host/local.webapp_links.json \
     > ~/.config/google-chrome/NativeMessagingHosts/local.webapp_links.json
   ```

3. Open `chrome://extensions`, turn on Developer mode, choose **Load unpacked** and pick `~/src/webapp-links`.
   Its ID should be `bkiofmighmebppojhfonpnlahippdfie`.

4. Optional: let Gmail and iCloud Mail send notifications without asking.

   ```sh
   sudo install -Dm644 host/mail-notifications.json /etc/opt/chrome/policies/managed/mail-notifications.json
   ```

**After changing `background.js` or `manifest.json`, press the reload button on `chrome://extensions`.** Chrome does not
pick up changes by itself.

## Files

| Path | Contents |
|---|---|
| `manifest.json`, `background.js` | The extension |
| `host/webapp-links-host` | Receives messages from the extension and opens windows |
| `host/webapp-show` | Shows, unhides or launches a web app window |
| `host/local.webapp_links.json` | Tells Chrome where the host is and which extension may use it |
| `host/mail-notifications.json` | Chrome policy for the mail notifications |
| `docs/how-it-works.md` | How it decides, how to add a site, and testing |

The files in `host/` are copies of the installed ones. After editing one, repeat step 2.

## Permissions

`tabs` and `webNavigation` let it see which address a new tab is opening and how. `nativeMessaging` lets it talk to the
helper. It makes no network requests. The helper only accepts `https://` addresses, and logs each one it opens to
`~/.cache/webapp-links.log`, so that file contains some browsing history.

## If it doesn't work

- **Nothing happens:** check `~/.cache/webapp-links.log`. No new line means Chrome didn't reach the helper, so check the
  path in `~/.config/google-chrome/NativeMessagingHosts/local.webapp_links.json` and the extension ID.
- **A line ends in `ok=False`:** the helper refused the address or couldn't start the window.
- **Anything else:** `chrome://extensions`, then **service worker** under Web App Links, shows the extension's warnings.

## Licence

[MIT](LICENSE)
