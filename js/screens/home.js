/* OpenTube TV — Home screen: Continue watching + Trending rails. */
(function () {
    const { KEYS } = window.OTV.config;
    const { videoCard, buildRail, emptyNote } = window.OTV.ui;
    const { navigate } = window.OTV.shell;
    const { invidious, toCard } = window.OTV;

    let built = false;

    function wireOpen(card) {
        card.addEventListener('click', () => {
            const id = card.dataset.videoId;
            if (id) navigate('player', { videoId: id });
        });
        return card;
    }

    function fmtRemaining(h) {
        const dur = h.video.duration || 0;
        const pos = (h.metadata.position_millis || 0) / 1000;
        const m = Math.round(Math.max(0, dur - pos) / 60);
        return m >= 1 ? m + ' min left' : 'almost done';
    }

    const homeScreen = {
        id: 'home',

        async activate(params, { restoring = false } = {}) {
            const el = document.getElementById('screen-home');
            if (restoring && built) return;
            if (!built) {
                el.innerHTML = '';
                el.appendChild(emptyNote('Loading…'));
            }
            try {
                await build(el);
                built = true;
            } catch (e) {
                el.innerHTML = '';
                el.appendChild(emptyNote('Could not load Home: ' + (e.message || e)));
                if (window.otvReport) window.otvReport('home build failed: ' + (e.message || e));
            }
        },

        deactivate() {},
        onMediaKey() {},
    };

    async function build(el) {
        const frag = document.createDocumentFragment();

        // ---- Continue watching (E2E history cache) ----
        let history = [];
        try { history = JSON.parse(localStorage.getItem(KEYS.history) || '[]'); } catch (e) { /* noop */ }
        const watching = history
            .filter(h => h.metadata && h.metadata.watched_state === 'watching' && h.video)
            .sort((a, b) => (b.metadata.added_date || 0) - (a.metadata.added_date || 0))
            .slice(0, 18);
        if (watching.length) {
            const items = watching.map(h => toCard({
                videoId: h.video.id,
                title: h.video.title,
                author: h.video.uploader && h.video.uploader.name,
                lengthSeconds: h.video.duration,
            }));
            let i = 0;
            frag.appendChild(buildRail('Continue watching', items, v => {
                const h = watching[i];
                const progress = h.metadata.position_millis && h.video.duration
                    ? h.metadata.position_millis / 1000 / h.video.duration : 0;
                const card = wireOpen(videoCard(v, {
                    progress,
                    sub: (h.video.uploader ? h.video.uploader.name : '') +
                         (h.metadata.position_millis ? ' · ' + fmtRemaining(h) : ''),
                }));
                card.dataset.videoId = v.id;
                i++;
                return card;
            }));
        }

        // ---- Trending ----
        try {
            const trending = await invidious.trending();
            const items = trending.slice(0, 18).map(toCard);
            if (items.length) {
                frag.appendChild(buildRail('Trending', items, v => wireOpen(videoCard(v))));
            }
        } catch (e) {
            frag.appendChild(emptyNote('Trending unavailable: ' + (e.message || e)));
        }

        el.innerHTML = '';
        el.appendChild(frag);
    }

    window.OTV.screens.home = homeScreen;
})();
