# leedirect

<p align="center">
  <picture>
    <source srcset="assets/banner/banner.svg">
    <img alt="leedirect: open a site's feed, land on its creator page. Post without scrolling." src="assets/banner/banner.png" width="1280">
  </picture>
</p>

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

## Install

Browsers only allow one-click installs from their own web stores, and
leedirect isn't in one. Either way below takes about a minute.

### Windows: with the installer

1. Download `leedirect-<version>-setup.exe` from this repository's
   **Releases** page and run it. It installs for your Windows user only and
   needs no administrator rights. The installer isn't code-signed, so Windows
   may say it "protected your PC". Choose **More info** → **Run anyway**.
2. On the last page, leave **Open Brave's extensions page** ticked and press
   **Finish**. The installer has already copied the extension's folder path for
   you.
3. In Brave, turn on **Developer mode** (top right), press **Load unpacked**,
   paste the path into the *Folder* box (Ctrl+V) and press **Select Folder**.
4. A settings tab opens. Press **allow tiktok.com** and accept the browser's
   question.

The installer also works with Chrome and Edge when Brave isn't installed. To
update, run a newer installer, then press the reload arrow on leedirect's card
in `brave://extensions`. To uninstall, press **Remove** on that card first,
then uninstall leedirect in Windows Settings → Apps.

### Any system: by hand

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
installer/        Windows installer (Inno Setup)
assets/banner/    the banner above, drawn by tools/make-banner.ps1
tools/            icon and banner generators, packaging and installer build
CHECKLIST.md      steps to try by hand in the browser
```

Run the tests with Node 22 or later. No browser is needed:

```
npm test
```

Redraw the icons with `npm run icons`. Build the release files (a zip of the
extension, and the Windows installer if [Inno Setup 6](https://jrsoftware.org/isinfo.php)
is installed) with:

```
powershell -ExecutionPolicy Bypass -File toolsuild.ps1
```

They go to `dist/`, which git ignores.

## Disclaimer

- **Unofficial.** leedirect is an independent project. It is not made by,
  affiliated with, sponsored or endorsed by TikTok or ByteDance, YouTube or
  Google, Instagram or Meta, Pinterest, Brave Software, or any other company
  named here.
- **Trademarks.** TikTok, TikTok Studio, YouTube, YouTube Studio, Google,
  Chrome, Instagram, Meta, Meta Business Suite, Pinterest, Brave, Microsoft
  Edge and Windows are trademarks of their respective owners. They are used
  only to say which sites and browsers leedirect works with.
- **Use at your own risk.** leedirect only changes which page opens in your
  own browser. It doesn't use these sites' services on your behalf, and it
  doesn't change your accounts. Sites change their addresses, so a rule can
  stop working, or catch a page it shouldn't, until you edit it. Following
  each site's own terms is up to you.
- **No warranty.** It is provided "as is", without warranty of any kind, as
  set out in the [license](LICENSE). The authors are not liable for any damage
  or loss arising from its use. Nothing here is legal advice.

## Security

Please report security problems privately, as described in
[SECURITY.md](SECURITY.md), not in public issues.

## License

[MIT](LICENSE). This repository contains no third-party code, and the
extension has no dependencies. The icons are drawn by `tools/make-icons.mjs`
in this repository. The banner at the top is drawn by `tools/make-banner.ps1`;
its lettering is set in Cascadia Code and Selawik (both SIL Open Font License
1.1) and converted to outlines, and the fonts themselves are not included. The
settings page in it is redrawn, not a screenshot. The installer is built with
[Inno Setup](https://jrsoftware.org/isinfo.php), whose license allows
distributing installers made with it.
