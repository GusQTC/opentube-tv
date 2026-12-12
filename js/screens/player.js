/* OpenTube TV — fullscreen player. DASH via shaka, progressive fallback.
 * Controls: ◀ ▶ seek ±10s · ▲▼ volume · OK play/pause · Back exit (UI peek first). */
(function () {
    const { invidious } = window.OTV;
    const { fmtTime } = window.OTV.ui;
    const { KEYS } = window.OTV.config;
    const toast = window.OTV.toast;

    let shakaPlayer = null;
    let uiVisible = true;
    let hideTimer = null;
    let seekStep = 10;

    const videoEl = () => document.getElementById('player-video');

    function showUi() {
        uiVisible = true;
        document.getElementById('player-ui').classList.remove('hidden-ui');
        clearTimeout(hideTimer);
        hideTimer = setTimeout(() => {
            if (!videoEl().paused) {
                uiVisible = false;
                document.getElementById('player-ui').classList.add('hidden-ui');
            }
        }, 4000);
    }

    function updateProgress() {
        const v = videoEl();
        const pct = v.duration ? (v.currentTime / v.duration) * 100 : 0;
        document.getElementById('player-progress-fill').style.width = pct + '%';
        document.getElementById('player-time').textContent =
            fmtTime(v.currentTime) + ' / ' + fmtTime(v.duration);
    }

    function setLoading(on) {
        document.getElementById('player-loading').classList.toggle('hidden', !on);
    }

    async function load(videoId, resumeMillis) {
        const v = videoEl();
        setLoading(true);
        try {
            const details = await invidious.video(videoId);
            document.getElementById('player-title').textContent = details.title || '';
        } catch (e) {
            document.getElementById('player-title').textContent = '';
        }

        const manifestUrl = invidious.dashManifestUrl(videoId);
        try {
            if (!window.shaka) throw new Error('shaka missing');
            if (!shaka.Player.isBrowserSupported()) throw new Error('browser unsupported');
            if (shakaPlayer) { try { shakaPlayer.destroy(); } catch (e) { /* noop */ } }
            shakaPlayer = new shaka.Player(v);
            shakaPlayer.configure({
                streaming: { bufferingGoal: 60, retryParameters: { maxAttempts: 5 } },
                manifest: { retryParameters: { maxAttempts: 5 } },
            });
            await shakaPlayer.load(manifestUrl);
        } catch (e) {
            if (window.otvReport) window.otvReport('dash failed: ' + (e.message || e));
            if (shakaPlayer) { try { shakaPlayer.destroy(); } catch (e2) { /* noop */ } shakaPlayer = null; }
            v.src = invidious.progressiveUrl(videoId);
        }

        if (resumeMillis > 0) {
            try { v.currentTime = resumeMillis / 1000; } catch (e) { /* noop */ }
        }
        await v.play().catch(() => {});
        setLoading(false);
        updateProgress();
        showUi();
    }

    const playerScreen = {
        id: 'player',

        async activate(params) {
            const videoId = params && params.videoId;
            if (!videoId) return;
            let resume = (params && params.resumeMillis) || 0;
            if (!resume) {
                try {
                    const history = JSON.parse(localStorage.getItem(KEYS.history) || '[]');
                    const h = history.find(x => x.video && x.video.id === videoId &&
                        x.metadata && x.metadata.watched_state === 'watching');
                    if (h) resume = h.metadata.position_millis || 0;
                } catch (e) { /* noop */ }
            }
            document.getElementById('player').classList.remove('hidden');
            await load(videoId, resume);
        },

        deactivate() {
            const v = videoEl();
            v.pause();
            if (shakaPlayer) { try { shakaPlayer.destroy(); } catch (e) { /* noop */ } shakaPlayer = null; }
            v.removeAttribute('src');
            v.load();
            document.getElementById('player').classList.add('hidden');
        },

        /** Returns true when Back was consumed (UI peek); false = exit player. */
        onBack() {
            if (!uiVisible) { showUi(); return true; }
            return false;
        },

        onMediaKey(kind) {
            const v = videoEl();
            if (kind === 'play') { v.play().catch(() => {}); showUi(); }
            else if (kind === 'pause') { v.pause(); showUi(); }
            else if (kind === 'stop') { v.pause(); this.onBack(); }
            else if (kind === 'ff') { seek(seekStep); }
            else if (kind === 'rew') { seek(-seekStep); }
        },

        onDirection(dir) {
            const v = videoEl();
            if (dir === 'left') seek(-seekStep);
            else if (dir === 'right') seek(seekStep);
            else if (dir === 'up') v.volume = Math.min(1, v.volume + 0.1);
            else if (dir === 'down') v.volume = Math.max(0, v.volume - 0.1);
            else if (dir === 'ok') {
                if (v.paused) { v.play().catch(() => {}); toast('Play'); }
                else { v.pause(); toast('Paused'); }
            }
            showUi();
        },
    };

    function seek(delta) {
        const v = videoEl();
        try {
            v.currentTime = Math.max(0, Math.min((v.duration || Infinity) - 1, v.currentTime + delta));
            toast((delta > 0 ? '+' : '') + seekStep + 's');
        } catch (e) { /* noop */ }
        showUi();
    }

    setInterval(() => {
        const p = document.getElementById('player');
        if (!p.classList.contains('hidden')) updateProgress();
    }, 500);

    window.OTV.screens.player = playerScreen;
})();
