/* OpenTube TV — fullscreen player. DASH via shaka, progressive fallback.
 * Controls: ◀ ▶ seek ±10s · ▲▼ volume · OK play/pause · Back exit (after UI peek). */

import { invidious, toCard } from '../api/invidious.js';
import { fmtTime } from '../ui.js';
import { KEYS } from '../config.js';
import { toast } from '../toast.js';

let shakaPlayer = null;
let currentVideo = null;
let hideTimer = null;
let uiVisible = true;
let seekStep = 10;

const video = () => document.getElementById('player-video');

function showUi() {
    uiVisible = true;
    document.getElementById('player-ui').classList.remove('hidden-ui');
    clearTimeout(hideTimer);
    hideTimer = setTimeout(() => {
        if (!video().paused) {
            uiVisible = false;
            document.getElementById('player-ui').classList.add('hidden-ui');
        }
    }, 4000);
}

function updateProgress() {
    const v = video();
    const pct = v.duration ? (v.currentTime / v.duration) * 100 : 0;
    document.getElementById('player-progress-fill').style.width = pct + '%';
    document.getElementById('player-time').textContent =
        fmtTime(v.currentTime) + ' / ' + fmtTime(v.duration);
}

function setLoading(on) {
    document.getElementById('player-loading').classList.toggle('hidden', !on);
}

async function load(videoId, resumeMillis) {
    const v = video();
    setLoading(true);
    currentVideo = { id: videoId };
    try {
        const details = await invidious.video(videoId);
        currentVideo.details = details;
        document.getElementById('player-title').textContent = details.title || '';
    } catch (e) {
        document.getElementById('player-title').textContent = '';
    }

    const manifestUrl = invidious.dashManifestUrl(videoId);
    try {
        if (!window.shaka) throw new Error('shaka missing');
        if (!shaka.Player.isBrowserSupported()) throw new Error('browser unsupported');
        if (shakaPlayer) shakaPlayer.destroy();
        shakaPlayer = new shaka.Player(v);
        shakaPlayer.configure({
            streaming: { bufferingGoal: 60, retryParameters: { maxAttempts: 5 } },
            manifest: { retryParameters: { maxAttempts: 5 } },
        });
        await shakaPlayer.load(manifestUrl);
    } catch (e) {
        console.warn('DASH failed, falling back to progressive:', e);
        if (shakaPlayer) { try { shakaPlayer.destroy(); } catch (e2) {} shakaPlayer = null; }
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

export const playerScreen = {
    id: 'player',

    async activate(params) {
        const videoId = params && params.videoId;
        if (!videoId) return;
        let resume = params.resumeMillis || 0;
        if (!resume) {
            // resume from history cache if present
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
        const v = video();
        v.pause();
        if (shakaPlayer) { try { shakaPlayer.destroy(); } catch (e) {} shakaPlayer = null; }
        v.removeAttribute('src');
        v.load();
        document.getElementById('player').classList.add('hidden');
        currentVideo = null;
    },

    /** Returns true when Back was consumed (UI peek); false = exit player. */
    onBack() {
        if (!uiVisible) { showUi(); return true; }
        return false;   // let the shell pop back to the previous screen
    },

    onMediaKey(kind) {
        const v = video();
        if (kind === 'play') { v.play().catch(() => {}); showUi(); }
        else if (kind === 'pause') { v.pause(); showUi(); }
        else if (kind === 'stop') { v.pause(); this.onBack && this.onBack(); }
        else if (kind === 'ff') { seek(seekStep); }
        else if (kind === 'rew') { seek(-seekStep); }
    },

    /** Arrow/OK handling for the player (runs when player is the active screen). */
    onDirection(dir) {
        const v = video();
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
    const v = video();
    try {
        v.currentTime = Math.max(0, Math.min((v.duration || Infinity) - 1, v.currentTime + delta));
        toast((delta > 0 ? '+' : '') + seekStep + 's');
    } catch (e) { /* noop */ }
    showUi();
}

// progress updates
setInterval(() => {
    const p = document.getElementById('player');
    if (!p.classList.contains('hidden')) updateProgress();
}, 500);
