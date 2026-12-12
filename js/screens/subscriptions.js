/* OpenTube TV — Subscriptions grid (E2E-decrypted channels). */
(function () {
    const { KEYS } = window.OTV.config;
    const { channelCard, emptyNote } = window.OTV.ui;
    const { navigate } = window.OTV.shell;
    const { sync } = window.OTV;

    const subscriptionsScreen = {
        id: 'subscriptions',
        channels: [],

        async activate() {
            const el = document.getElementById('screen-subscriptions');
            let channels = this.channels;

            if (!channels.length) {
                try {
                    const cached = JSON.parse(localStorage.getItem(KEYS.subscriptions) || 'null');
                    if (Array.isArray(cached) && cached.length) channels = cached;
                } catch (e) { /* noop */ }
            }

            this.refresh().catch(e => console.warn('subscriptions refresh failed', e));

            if (!channels.length) {
                el.innerHTML = '';
                el.appendChild(emptyNote('Loading subscriptions…'));
                return;
            }
            this.render(el, channels);
        },

        async refresh() {
            const { data } = await sync.decryptCollection('subscriptions');
            if (Array.isArray(data) && data.length) {
                this.channels = data;
                localStorage.setItem(KEYS.subscriptions, JSON.stringify(data));
                const el = document.getElementById('screen-subscriptions');
                if (el.classList.contains('hidden')) return;
                if (!el.querySelector('.grid') || data.length !== this._renderedCount) this.render(el, data);
            }
        },

        render(el, channels) {
            this._renderedCount = channels.length;
            el.innerHTML = '';
            const title = document.createElement('div');
            title.className = 'screen-title';
            title.textContent = `Subscriptions (${channels.length})`;
            el.appendChild(title);
            const grid = document.createElement('div');
            grid.className = 'grid';
            for (const ch of channels.slice().sort((a, b) => a.name.localeCompare(b.name))) {
                const card = channelCard(ch);
                card.addEventListener('click', () => navigate('channel', { channelId: ch.id, name: ch.name }));
                grid.appendChild(card);
            }
            el.appendChild(grid);
        },

        deactivate() {},
        onMediaKey() {},
    };

    window.OTV.screens.subscriptions = subscriptionsScreen;
})();
