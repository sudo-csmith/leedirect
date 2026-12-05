# Checklist: try it by hand in Brave

The unit tests cover address matching and rule storage. These steps cover what
only a real browser can show. Tick each one off.

## Install with the installer (Windows)

- [ ] Run `leedirect-<version>-setup.exe`. The pages say it is unofficial,
      show the MIT License, and ask for no administrator rights.
- [ ] The "One last step in Brave" page shows the folder, and Ctrl+V in
      Notepad pastes that same path. **Copy** works too.
- [ ] Finish, with **Open Brave's Extensions page** ticked → Brave opens
      `brave://extensions`. If it opens a blank tab instead, note it.
- [ ] Developer mode on → **Load unpacked** → Ctrl+V into the *Folder* box →
      **Select Folder** → leedirect appears.
- [ ] Run the installer again. The page says "updated". Press the reload arrow
      on leedirect's card, and it still works.
- [ ] Windows Settings → Apps lists **leedirect** with its icon. Uninstalling
      first asks you to remove it from Brave too, then removes its folder.

## Install by hand

- [ ] `brave://extensions` → Developer mode on → **Load unpacked** → choose the
      `extension` folder.
- [ ] The card shows no red **Errors** button.
- [ ] **Details** → *Site access* shows no sites allowed yet.
- [ ] A settings tab opened by itself, with a yellow banner asking to allow
      tiktok.com.

## TikTok (on from the start)

- [ ] Press **allow tiktok.com**. The browser's question names tiktok.com
      only. Afterwards the banner is gone and the TikTok row shows a green dot.
- [ ] Type `tiktok.com` in the address bar → you land on TikTok Studio.
- [ ] Same for `tiktok.com/foryou`, `/following`, `/explore`, `/friends`,
      `/live`, `/en`.
- [ ] In TikTok Studio, click the link back to TikTok's home page → you end up
      in Studio again. This tests pages that change without reloading.
- [ ] Open a single video link (`tiktok.com/@someone/video/…`) → it plays.
- [ ] Open a profile (`tiktok.com/@someone`) → it stays.
- [ ] Sign out. Open `tiktok.com/login` → the sign-in page stays. Sign in →
      you can finish signing in.

## Left-click list

- [ ] Click the icon → four rules, only TikTok switched on.
- [ ] Switch TikTok off → `tiktok.com/foryou` now shows the feed. Switch it on
      again → redirected again.

## Right-click menu

- [ ] Right-click the icon → *Add a rule for this site*, *Pause for 10
      minutes*, *Turn off for this site*, *Manage rules*.
- [ ] **Pause for 10 minutes** → the icon shows `II`, `tiktok.com` shows the
      feed, and the list says *paused · back …*. Press **resume now** → the
      `II` goes and redirects work again.
- [ ] Pause again and wait 10 minutes → redirects start again by themselves.
- [ ] On a TikTok tab, **Turn off for this site** → the icon flashes `off`,
      and the TikTok switch is now off. Switch it back on.
- [ ] On a site with no rule, **Turn off for this site** → the icon flashes
      `none`.
- [ ] **Manage rules** → the settings page opens.

## Adding your own rule

- [ ] On any other site (for example a news site), right-click the icon →
      **Add a rule for this site**. The settings page opens with the site and
      the page's path filled in.
- [ ] Fill in *go to* and press **save** → the browser asks about that site
      only. Accept → the rule works.
- [ ] `brave://extensions` → Details → *Site access* now lists tiktok.com and
      that site, and nothing else.
- [ ] Delete that rule → the site disappears from *Site access*.

## The other ready-made rules

Sites change their addresses, so check that each feed address still exists.

- [ ] **YouTube:** switch it on → the browser asks about youtube.com only.
      `youtube.com` and `youtube.com/feed/subscriptions` → YouTube Studio.
      A `/watch?v=…` link plays. The **Sign in** button reaches Google's
      sign-in page.
- [ ] **Instagram:** switch it on. `instagram.com/explore/` → Meta Business
      Suite. `instagram.com/accounts/login/` stays. A post link (`/p/…`) opens.
- [ ] **Pinterest:** switch it on. `pinterest.com/today/` → Pin builder.
      `pinterest.com/login/` stays. A pin link (`/pin/…`) opens.
- [ ] Switch off the ones you don't want.

## Settings checks

- [ ] Edit a rule and set *go to* to `http://example.com` → refused (must be
      https).
- [ ] Set TikTok's *go to* to `https://www.tiktok.com/foryou` → refused (it
      would send you in a circle). Cancel.
- [ ] **export rules** → a `leedirect-rules.json` file downloads.
- [ ] Delete the Pinterest rule, then **import · add to mine** with that file
      → Pinterest is back.
- [ ] **import** any file that is not an export → *Nothing imported*, and your
      rules are unchanged.
- [ ] Delete a ready-made rule, then **add ready-made rules back** → it
      returns.

## Speed

- [ ] Open `tiktok.com/tiktokstudio` directly and note how long it takes.
      Then type `tiktok.com`. If both take about as long, the time is TikTok
      Studio loading, not the redirect.
- [ ] Typing `tiktok.com` goes straight to Studio. The feed never shows,
      not even for a moment.
- [ ] Click a `tiktok.com` link on another site (for example in a search
      result). Note whether the feed shows for a moment before Studio.

## Nothing sent anywhere

- [ ] `brave://extensions` → the extension's card → **service worker** →
      Network tab. Browse TikTok for a minute: the list stays empty.
