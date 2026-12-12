/* OpenTube TV — config defaults. Overridable in Settings (persisted in localStorage). */

export const DEFAULTS = {
    // OpenTubeX sync server (https required: WebCrypto + valid cert via caddy-mirror)
    syncUrl: 'https://guavojellyfin.duckdns.org:8464',
    // OpenTubeX web origin (Invidious API + DASH manifest are proxied behind it)
    apiBase: 'https://guavojellyfin.duckdns.org:8468',
    username: 'guavo',
};

export const KEYS = {
    jwt: 'otv.jwt',
    privacyKey: 'otv.privacyKey',      // exported raw AES key (b64), not the passphrase
    privacySalt: 'otv.privacySalt',
    subscriptions: 'otv.subsCache',
    history: 'otv.historyCache',
    settings: 'otv.settings',
};

export function loadSettings() {
    try {
        return Object.assign({}, DEFAULTS, JSON.parse(localStorage.getItem(KEYS.settings) || '{}'));
    } catch (e) {
        return Object.assign({}, DEFAULTS);
    }
}

export function saveSettings(patch) {
    const s = Object.assign(loadSettings(), patch);
    localStorage.setItem(KEYS.settings, JSON.stringify(s));
    return s;
}
