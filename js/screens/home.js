/* OpenTube TV — Home screen: Continue watching + Trending rails. */

import { invidious, toCard } from '../api/invidious.js';
import { buildRail, videoCard, emptyNote } from '../ui.js';
import { navigate } from '../shell.js';
import { KEYS } from '../config.js';

let built = false;

function openVideo(cardEl) {
    const id = cardEl.dataset.videoId;
    if (id) navigate('player', { videoId: id });
}

function wireOpen(card) {
    card.addEventListener('click', () => openVideo(card));
    return card;
}

export const homeScreen = {
    id: 'home',

    async activate(params, { restoring = false } = {}) {
        if (restoring && built) return;
        const el = document.getElementById('screen-home');
        if (!built) {
            el.innerHTML = '';
            el.appendChild(emptyNote('Loading…'));
        }
        // rebuild in background even when restoring (cheap: 2 requests, cached by browser)
        try {
            await this.build(el);
            built = true;
        } catch (e) {
            el.innerHTML = '';
            el.appendChild(emptyNote('Could not load Home: ' + (e.message || e)));
        }
    },

    deactivate() {},

    async build(el) {
        const frag = document.createDocumentFragment();

        // ---- Continue watching (from E2E history cache) ----
        let history = [];
        try { history = JSON.parse(localStorage.getItem(KEYS.history) || '[]'); } catch (e) { /* noop */ }
        const watching = history
            .filter(h => h.metadata && h.metadata.watched_state === 'watching' && h.video)
            .sort((a, b) => (b.metadata.added_date || 0) - (a.metadata.added_date || 0))
            .slice(0, 18);
        if (watching.length) {
            const items = watching.map(h => Object.assign(toCard({
                videoId: h.video.id,
                title: h.video.title,
                author: h.video.uploader && h.video.uploader.name,
                lengthSeconds: h.video.duration,
            }), {}));
            const progressOf = h => h.metadata.position_millis && h.video.duration
                ? h.metadata.position_millis / 1000 / h.video.duration : 0;
            let i = 0;
            frag.appendChild(buildRail('Continue watching', items, v => {
                const card = wireOpen(videoCard(v, {
                    progress: progressOf(watching[i]),
                    sub: (watching[i].video.uploader ? watching[i].video.uploader.name : '') +
                         (watching[i].metadata.position_millis ? ' · ' + fmtRemaining(watching[i]) : ''),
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
    },

    onMediaKey() {},
};

function fmtRemaining(h) {
    const dur = h.video.duration || 0;
    const pos = (h.metadata.position_millis || 0) / 1000;
    const left = Math.max(0, dur - pos);
    const m = Math.round(left / 60);
    return m >= 1 ? m + ' min left' : 'almost done';
}
