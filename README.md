# leedirect

A redirect extension for Chromium browsers (Brave, Chrome, Edge). Open a
site's feed, and it redirects you to that site's creator page instead, so you
can post without scrolling.

It works from rules. Each rule says which **sites** it covers, which
**addresses count as the feed**, and **where to go instead**.

## Ready-made rules

| Rule | Feed addresses | Goes to | At first |
|---|---|---|---|
| TikTok → TikTok Studio | `/`, language home pages such as `/en`, `/foryou`, `/following`, `/explore`, `/friends`, `/live` | tiktok.com/tiktokstudio | **on** |
| YouTube → YouTube Studio | `/`, `/feed/subscriptions`, `/feed/trending`, `/feed/explore`, `/shorts` | studio.youtube.com | off |
| Instagram → Meta Business Suite | `/`, `/explore`, `/reels` | business.facebook.com/latest/home | off |
| Pinterest → Pin builder | `/`, `/today`, `/ideas` | pinterest.com/pin-creation-tool | off |

Links to a single video, post, pin or profile still open normally, so links
people send you keep working. Sites change their addresses from time to time.
If a feed slips through, edit the rule on the settings page.

**Sign-in pages are never redirected.** Rules only list feed addresses, and any
address whose path contains words such as `login`, `signin`, `signup`, `auth`,
`sso`, `checkpoint`, `challenge` or `password` is always left alone, for every
rule, including the ones you write. The tests check this for every ready-made
rule.

**Instagram:** when you are signed out, Instagram shows its sign-in form on the
home page, which this rule redirects. Sign in at
`instagram.com/accounts/login/` instead; that page is never redirected.
Meta Business Suite works only if your Instagram account is linked to it. If
yours isn't, point the rule somewhere else.

## Using it

- **Left-click the icon:** your rules, each with an on/off switch, plus *pause*
  and *manage rules*.
- **Right-click the icon:**
  - *Add a rule for this site*: opens the settings page with the current site
    and page filled in.
  - *Pause for 10 minutes*: everything stops; the icon shows `II` until it
    starts again by itself.
  - *Turn off for this site*: switches off the rules for the site you are on.
    The icon shows `none` briefly if there were none.
  - *Manage rules*: opens the settings page.
- **Settings page:** add, edit, delete and switch rules; export them to a JSON
  file and import them back, either added to yours or replacing them.

### Writing feed addresses

Feed addresses are paths, one per line:

| Pattern | Matches |
|---|---|
| `/` | the home page only |
| `/explore` | that page only |
| `/explore/**` | that page and everything under it |
| `*` | any text within one part of the path, as in `/*/live` |
| `?` | one letter, as in `/??` for `/en` |

A slash at the end is optional, upper and lower case don't matter, and the part
of an address after `?` or `#` is ignored. A rule is refused if its destination
counts as a feed, its own or another rule's, since that would send you round in
circles.

## What it can and cannot see

| It can | It cannot |
|---|---|
| See the address of tabs on sites you have allowed, and redirect them | See any site you haven't allowed |
| See the address of the tab you are on, at the moment you pick an item from the icon's right-click menu | Read page content, passwords, cookies or your browsing history |
| Keep your rules in this browser, on this device | Send anything anywhere. It makes no network requests, loads no remote code and has no analytics. Its pages are locked down so they could not connect anywhere even by mistake (`connect-src 'none'`). |

Rules are kept in the browser's local extension storage. They are not synced to
other devices.

### Permissions

| Permission | Why |
|---|---|
| `declarativeNetRequestWithHostAccess` | Lets the browser redirect feed pages before they load, only on allowed sites |
| `storage` | Keeps your rules on this device |
| `contextMenus` | The right-click menu on the icon |
| `alarms` | Ends a pause after 10 minutes |
| `activeTab` | Reads the current tab's address when you use the right-click menu |
| Site access (optional) | Asked for **one site at a time**, when you save or turn on a rule for it. The browser shows you exactly which site. When you delete the last rule for a site, its access is given back. |

None of these shows a warning at install. The extension starts with access to
no site at all. On first run the settings page asks you to allow tiktok.com for
the TikTok rule.

## Install (unpacked)

1. Download or clone this repository, and keep it somewhere it can stay. The
   browser loads the extension from that folder every time.
2. Open `brave://extensions` (in Chrome: `chrome://extensions`).
3. Turn on **Developer mode** (top right).
4. Press **Load unpacked** and choose the **`extension`** folder inside this
   repository.
5. A settings tab opens. Press **allow tiktok.com** and accept the browser's
   question.
6. Optional: pin the icon via the puzzle-piece menu in the toolbar.

To update after pulling changes, press the reload arrow on the extension's card
in `brave://extensions`. To remove it, press **Remove** there.

## Troubleshooting

- **"Too many redirects", or a page keeps bouncing.** Usually you are signed
  out and the site sends you from the creator page back to its home page.
  Right-click the icon, choose *Pause for 10 minutes*, then sign in.
- **A rule is on but nothing happens.** Open the settings page. If the rule
  says *needs access*, press *allow*.

## Development

There are no dependencies and no build step. The `extension/` folder is the
extension exactly as the browser loads it.

```
extension/
  manifest.json   permissions and entry points
  background.js   redirect rules, address changes, right-click menu, pause
  match.js        which addresses count as a feed (no browser APIs)
  store.js        saving, checking, exporting and importing rules (no browser APIs)
  presets.js      the ready-made rules
  ui.js           helpers shared by the popup and settings page
  popup.*         the left-click list
  options.*       the settings page
  theme.css       the look
  icons/          generated by tools/make-icons.mjs
test/             unit tests for matching and storage
tools/            icon generator
CHECKLIST.md      steps to try by hand in the browser
```

Run the tests with Node 22 or later. No browser is needed:

```
npm test
```

Redraw the icons with `npm run icons`.

## Licence

None chosen yet.
