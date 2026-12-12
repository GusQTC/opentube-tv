/* OpenTube TV — boot. */
(function () {
    const { loadSettings, KEYS } = window.OTV.config;
    const { sync, invidious } = window.OTV;
    const shell = window.OTV.shell;

    // screen registration (load order in index.html guarantees OTV.screens.* exists)
    shell.registerScreen('home', window.OTV.screens.home);
    shell.registerScreen('subscriptions', window.OTV.screens.subscriptions);
    shell.registerScreen('search', window.OTV.screens.search);
    shell.registerScreen('channel', window.OTV.screens.channel);
    shell.registerScreen('settings', window.OTV.screens.settings);
    shell.registerScreen('player', window.OTV.screens.player);

    shell.registerTvKeys();
    shell.buildTopNav();

    async function warmCaches() {
        shell.splashStatus('Decrypting your subscriptions…');
        const subs = await sync.decryptCollection('subscriptions');
        if (subs.data) localStorage.setItem(KEYS.subscriptions, JSON.stringify(subs.data));

        shell.splashStatus('Loading watch history…');
        const hist = await sync.decryptCollection('history');
        if (hist.data) localStorage.setItem(KEYS.history, JSON.stringify(hist.data));
    }

    async function boot() {
        if (window.otvLog) window.otvLog('boot: start secure=' + window.isSecureContext +
            ' subtle=' + !!(window.crypto && window.crypto.subtle));
        const s = loadSettings();
        sync.configure(s.syncUrl, localStorage.getItem(KEYS.jwt));
        invidious.configure(s.apiBase);

        const revealTimer = setTimeout(() => shell.revealApp(), 10000);

        const jwt = localStorage.getItem(KEYS.jwt);
        if (!jwt) {
            // one-shot auto-provision from the local-only debug file (never committed):
            // fills the Settings form, connects once, then wipes the creds from memory.
            if (window.OTV_DEBUG_CREDS && window.OTV.screens.settings.connect) {
                if (window.otvLog) window.otvLog('boot: auto-provision');
                clearTimeout(revealTimer);
                shell.splashStatus('Signing in…');
                shell.revealApp();
                shell.navigate('settings');
                const st = window.OTV.screens.settings;
                // wait for the settings form to build
                setTimeout(() => {
                    const inputs = {};
                    document.querySelectorAll('.settings-form .field input').forEach(inp => {
                        const lab = inp.closest('.field').querySelector('label').textContent;
                        if (lab.indexOf('Sync server') === 0) inputs.syncUrl = inp;
                        else if (lab.indexOf('OpenTubeX web') === 0) inputs.apiBase = inp;
                        else if (lab.indexOf('Username') === 0) inputs.username = inp;
                        else if (lab.indexOf('Password') === 0) inputs['otv-password'] = inp;
                        else if (lab.indexOf('Privacy') === 0) inputs['otv-passphrase'] = inp;
                    });
                    inputs.syncUrl.value = s.syncUrl;
                    inputs.apiBase.value = s.apiBase;
                    inputs.username.value = s.username;
                    inputs['otv-password'].value = window.OTV_DEBUG_CREDS.password;
                    inputs['otv-passphrase'].value = window.OTV_DEBUG_CREDS.passphrase;
                    st.connect(inputs).then(() => {
                        window.OTV_DEBUG_CREDS = null;
                        if (st._connected) {
                            shell.navigate('home');
                        }
                    });
                }, 300);
                return;
            }
            if (window.otvLog) window.otvLog('boot: no jwt -> settings');
            clearTimeout(revealTimer);
            shell.splashStatus('Sign in to your sync server');
            shell.revealApp();
            shell.navigate('settings');
            return;
        }

        try {
            await sync.loadManifest();          // validates the JWT
            if (window.otvLog) window.otvLog('boot: jwt ok');
            await warmCaches();
            if (window.otvLog) window.otvLog('boot: caches warm');
            clearTimeout(revealTimer);
            shell.revealApp();
            shell.navigate('home');
            if (window.otvLog) window.otvLog('boot: home');
        } catch (e) {
            if (window.otvReport) window.otvReport('boot failed: ' + (e.message || e));
            clearTimeout(revealTimer);
            shell.splashStatus('Connection problem: ' + (e.message || e));
            shell.revealApp();
            shell.navigate(e.status === 401 ? 'settings' : 'home');
        }
    }

    boot();
})();
