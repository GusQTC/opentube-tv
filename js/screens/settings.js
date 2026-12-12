/* OpenTube TV — Settings: server URLs, account, privacy passphrase. */
(function () {
    const { loadSettings, saveSettings, KEYS } = window.OTV.config;
    const { sync } = window.OTV;
    const { invidious } = window.OTV;
    const toast = window.OTV.toast;

    let statusEl = null;

    const settingsScreen = {
        id: 'settings',

        async activate() {
            const el = document.getElementById('screen-settings');
            if (el.querySelector('.settings-form')) return;
            const s = loadSettings();

            el.innerHTML = '';
            const title = document.createElement('div');
            title.className = 'screen-title';
            title.textContent = 'Settings';
            el.appendChild(title);

            const form = document.createElement('div');
            form.className = 'settings-form';

            const fields = [
                ['syncUrl', 'Sync server URL (https)'],
                ['apiBase', 'OpenTubeX web origin (Invidious API)'],
                ['username', 'Username'],
                ['otv-password', 'Password', 'password'],
                ['otv-passphrase', 'Privacy passphrase (E2E)', 'password'],
            ];
            const inputs = {};
            for (const [key, label, type] of fields) {
                const wrap = document.createElement('div');
                wrap.className = 'field';
                const lab = document.createElement('label');
                lab.textContent = label;
                wrap.appendChild(lab);
                const input = document.createElement('input');
                input.className = 'focusable';
                input.type = type || 'text';
                if (key !== 'otv-password' && key !== 'otv-passphrase') input.value = s[key] || '';
                else input.placeholder = '••••••••';
                inputs[key] = input;
                wrap.appendChild(input);
                form.appendChild(wrap);
            }

            statusEl = document.createElement('div');
            statusEl.className = 'settings-status';
            form.appendChild(statusEl);

            const btn = document.createElement('button');
            btn.className = 'btn primary focusable';
            btn.textContent = 'Save & connect';
            btn.addEventListener('click', () => this.connect(inputs));
            form.appendChild(btn);

            const note = document.createElement('div');
            note.className = 'settings-note';
            note.textContent = 'The password and passphrase are used once to log in and derive the ' +
                'E2E key; only the derived key and the session token are stored on this TV.';
            form.appendChild(note);

            const clear = document.createElement('button');
            clear.className = 'btn focusable';
            clear.style.marginTop = '30px';
            clear.textContent = 'Clear stored data';
            clear.addEventListener('click', () => {
                for (const k of [KEYS.jwt, KEYS.privacyKey, KEYS.privacySalt, KEYS.subscriptions, KEYS.history]) {
                    localStorage.removeItem(k);
                }
                location.reload();
            });
            form.appendChild(clear);

            el.appendChild(form);

            const logged = localStorage.getItem(KEYS.jwt);
            this.setStatus(logged ? 'Signed in. Collections refresh in the background.'
                                  : 'Not signed in — fill the fields and press Save & connect.');
        },

        setStatus(text) {
            if (statusEl) statusEl.textContent = text;
            if (window.otvLog) window.otvLog('settings: ' + text);
        },

        async connect(inputs) {
            const s = saveSettings({
                syncUrl: inputs.syncUrl.value.trim(),
                apiBase: inputs.apiBase.value.trim(),
                username: inputs.username.value.trim(),
            });
            sync.configure(s.syncUrl, null);
            invidious.configure(s.apiBase);
            const password = inputs['otv-password'].value;
            const passphrase = inputs['otv-passphrase'].value;
            try {
                this.setStatus('Logging in…');
                const jwt = await sync.login(s.syncUrl, s.username, password);
                localStorage.setItem(KEYS.jwt, jwt);
                sync.configure(s.syncUrl, jwt);

                if (passphrase) {
                    this.setStatus('Deriving E2E key (one moment)…');
                    const manifest = await sync.loadManifest();
                    const subsCol = manifest.collections.find(c => c.collection === 'subscriptions');
                    const payload = subsCol ? (await sync.fetchCollection('subscriptions')).payload : null;
                    await sync.preparePrivacyKey(payload, passphrase);
                }
                this.setStatus('Connected. Loading collections…');

                const { data } = await sync.decryptCollection('subscriptions');
                if (Array.isArray(data)) localStorage.setItem(KEYS.subscriptions, JSON.stringify(data));
                const hist = await sync.decryptCollection('history');
                if (hist.data) localStorage.setItem(KEYS.history, JSON.stringify(hist.data));

                this.setStatus('Done. Press Back to start using OpenTube TV.');
                this._connected = true;
                toast('Signed in as ' + s.username);
            } catch (e) {
                this.setStatus('Failed: ' + (e.message || e));
                if (window.otvReport) window.otvReport('settings connect failed: ' + (e.message || e));
                toast('Connect failed — see status');
            }
        },

        deactivate() {},
        onMediaKey() {},
    };

    window.OTV.screens.settings = settingsScreen;
})();
