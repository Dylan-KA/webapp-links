// When a web app window (omarchy-launch-webapp) opens a link to its own site in
// a new tab or window, Chrome puts it in a normal browser window. Close that tab
// and have the native host open the link as a web app window instead.
// Links to other sites are left alone and open in Chrome as usual.

const ALIASES = { "twitter.com": "x.com", "youtu.be": "youtube.com" }

function site(url) {
  try {
    const { protocol, hostname } = new URL(url)
    if (protocol !== "https:") return null
    const host = hostname.replace(/^(www|m|mobile)\./, "")
    return ALIASES[host] || host
  } catch {
    return null
  }
}

async function windowType(tab) {
  return (await chrome.windows.get(tab.windowId)).type
}

// A target=_blank tab is created just before its URL is known, so wait briefly.
async function openedUrl(tab) {
  for (let tries = 0; tries < 20; tries++) {
    const url = tab.pendingUrl || tab.url
    if (url) return url
    await new Promise((resolve) => setTimeout(resolve, 25))
    tab = await chrome.tabs.get(tab.id)
  }
}

// Not webNavigation.onCreatedNavigationTarget: it never fires on x.com.
chrome.tabs.onCreated.addListener(async (tab) => {
  if (tab.openerTabId === undefined || tab.incognito) return
  try {
    const source = await chrome.tabs.get(tab.openerTabId)
    // Web app windows report "app" (or "popup"); browser windows "normal".
    if ((await windowType(source)) === "normal" || (await windowType(tab)) !== "normal") return

    const url = await openedUrl(tab)
    const target = site(url)
    if (!target || site(source.url) !== target) return

    // Only close the tab once the host has accepted the link.
    const reply = await chrome.runtime.sendNativeMessage("local.webapp_links", { url })
    if (reply?.ok) await chrome.tabs.remove(tab.id)
  } catch (error) {
    console.warn("Web App Links:", error)
  }
})

// Mail web apps: a Gmail or iCloud Mail page opened in a normal Chrome tab from
// anywhere (a notification click, a link in another app) goes to the app window
// instead. The page loads in the existing app window, which is then shown (even
// if close-or-hide tucked it away), or the app is launched first.
const MAIL_APPS = [
  { match: (u) => u.hostname === "mail.google.com",
    windowClass: "chrome-mail.google.com__-Default", appUrl: "https://mail.google.com" },
  { match: (u) => u.hostname === "www.icloud.com" && u.pathname.startsWith("/mail"),
    windowClass: "chrome-www.icloud.com__mail_-Default", appUrl: "https://www.icloud.com/mail/" },
]

function mailApp(url) {
  try {
    const u = new URL(url)
    return u.protocol === "https:" ? MAIL_APPS.find((app) => app.match(u)) : undefined
  } catch {
    return undefined
  }
}

async function appTab(app) {
  const windows = await chrome.windows.getAll({ populate: true })
  for (const win of windows) {
    if (win.type === "normal") continue
    const tab = win.tabs.find((t) => mailApp(t.url || t.pendingUrl || "") === app)
    if (tab) return tab
  }
}

chrome.tabs.onCreated.addListener(async (tab) => {
  if (tab.incognito) return
  try {
    if ((await windowType(tab)) !== "normal") return
    // Opened from a web app window: the listener above handles that.
    if (tab.openerTabId !== undefined) {
      const opener = await chrome.tabs.get(tab.openerTabId).catch(() => undefined)
      if (opener && (await windowType(opener)) !== "normal") return
    }
    const url = await openedUrl(tab)
    const app = mailApp(url)
    if (!app) return

    let target = await appTab(app)
    const reply = await chrome.runtime.sendNativeMessage("local.webapp_links",
      { show: app.windowClass, launch: app.appUrl })
    if (!reply?.ok) return
    await chrome.tabs.remove(tab.id)

    // Not open yet: wait for the launched app window, then send it the page.
    for (let tries = 0; !target && tries < 60; tries++) {
      await new Promise((resolve) => setTimeout(resolve, 250))
      target = await appTab(app)
    }
    if (target && url.replace(/\/$/, "") !== app.appUrl.replace(/\/$/, "")) {
      await chrome.tabs.update(target.id, { url })
    }
  } catch (error) {
    console.warn("Web App Links:", error)
  }
})

// GitHub: a link to github.com followed in a normal Chrome window, or sent to
// Chrome by another app, opens as a web app window instead. Decided when the
// page commits, because only then is it known how it was opened (and redirects
// such as t.co are resolved). Left in Chrome: typed addresses, bookmarks,
// restored tabs, links followed from a GitHub page already in Chrome, and
// sign-in / app-install pages, which have to return to the site that sent them.
const GITHUB_STAYS = /^\/(login|session|sessions|apps)(\/|$)/
const cameFrom = new Map() // tabId -> page the current navigation came from

// A new tab came from its opener. Noted now: Chrome forgets the opener later.
chrome.tabs.onCreated.addListener(async ({ id, openerTabId }) => {
  if (openerTabId === undefined) return
  const opener = await chrome.tabs.get(openerTabId).catch(() => undefined)
  if (opener?.url && !cameFrom.has(id)) cameFrom.set(id, opener.url)
})

chrome.webNavigation.onBeforeNavigate.addListener(async ({ tabId, frameId }) => {
  if (frameId !== 0) return
  const tab = await chrome.tabs.get(tabId).catch(() => undefined)
  if (tab?.url && tab.url !== "about:blank") cameFrom.set(tabId, tab.url)
})
chrome.tabs.onRemoved.addListener((tabId) => cameFrom.delete(tabId))

chrome.webNavigation.onCommitted.addListener(async (nav) => {
  if (nav.frameId !== 0 || site(nav.url) !== "github.com") return
  const from = cameFrom.get(nav.tabId)
  // "start_page" is how links from other apps arrive.
  if (!["link", "start_page"].includes(nav.transitionType)) return
  if (nav.transitionQualifiers.some((q) => q === "forward_back" || q === "from_address_bar")) return
  if (GITHUB_STAYS.test(new URL(nav.url).pathname) || site(from) === "github.com") return
  try {
    const tab = await chrome.tabs.get(nav.tabId)
    if (tab.incognito || (await windowType(tab)) !== "normal") return
    const reply = await chrome.runtime.sendNativeMessage("local.webapp_links", { url: nav.url })
    if (!reply?.ok) return
    // Return to the page the link was on; a tab opened just for it has none.
    await chrome.tabs.goBack(nav.tabId).catch(() => chrome.tabs.remove(nav.tabId))
  } catch (error) {
    console.warn("Web App Links:", error)
  }
})
