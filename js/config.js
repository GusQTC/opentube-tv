/* OpenTube TV — settings + storage keys. */
(function () {
    const DEFAULTS = {
        syncUrl: 'https://guavojellyfin.duckdns.org:8464',
        apiBase: 'https://guavojellyfin.duckdns.org:8468',
        username: 'guavo',
    };
    const KEYS = {
        jwt: 'otv.jwt',
        privacyKey: 'otv.privacyKey',      // exported raw AES key (b64), not the passphrase
        privacySalt: 'otv.privacySalt',
        subscriptions: 'otv.subsCache',
        history: 'otv.historyCache',
        settings: 'otv.settings',
    };

    function loadSettings() {
        try {
            return Object.assign({}, DEFAULTS, JSON.parse(localStorage.getItem(KEYS.settings) || '{}'));
        } catch (e) {
            return Object.assign({}, DEFAULTS);
        }
    }

    function saveSettings(patch) {
        const s = Object.assign(loadSettings(), patch);
        localStorage.setItem(KEYS.settings, JSON.stringify(s));
        return s;
    }

    window.OTV.config = { DEFAULTS, KEYS, loadSettings, saveSettings };
})();
