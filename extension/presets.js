// presets.js: the ready-made rules. TikTok is on from the start; the others
// stay off until you turn them on. Each lists feed addresses only, so links to
// a single video, post, pin or profile still open normally.

export const PRESETS = [
  {
    id: 'tiktok',
    name: 'TikTok → TikTok Studio',
    enabled: true,
    hosts: ['tiktok.com', 'www.tiktok.com'],
    // Home, language home pages such as /en or /en-GB, and the feed tabs.
    feed: ['/', '/??', '/??-??', '/foryou/**', '/following/**', '/explore/**',
      '/friends/**', '/live/**'],
    destination: 'https://www.tiktok.com/tiktokstudio',
  },
  {
    id: 'youtube',
    name: 'YouTube → YouTube Studio',
    enabled: false,
    hosts: ['youtube.com', 'www.youtube.com', 'm.youtube.com'],
    // Home, the feed pages, and the Shorts feed itself (not /shorts/<id>).
    feed: ['/', '/feed/subscriptions', '/feed/trending', '/feed/explore', '/shorts'],
    destination: 'https://studio.youtube.com/',
  },
  {
    id: 'instagram',
    name: 'Instagram → Meta Business Suite',
    enabled: false,
    hosts: ['instagram.com', 'www.instagram.com'],
    // Home, Explore, and the Reels feed (not /reel/<id> or /reels/<id>).
    // Signed out, Instagram shows its sign-in form at "/" too: sign in at
    // instagram.com/accounts/login/ instead, which is never redirected.
    feed: ['/', '/explore/**', '/reels'],
    destination: 'https://business.facebook.com/latest/home',
  },
  {
    id: 'pinterest',
    name: 'Pinterest → Pin builder',
    enabled: false,
    hosts: ['pinterest.com', 'www.pinterest.com'],
    feed: ['/', '/today/**', '/ideas/**'],
    destination: 'https://www.pinterest.com/pin-creation-tool/',
  },
];
