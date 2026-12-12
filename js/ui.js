/* OpenTube TV — card/rail builders. */
(function () {
    function fmtTime(s) {
        s = Math.max(0, Math.floor(s || 0));
        const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
        return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(sec).padStart(2, '0');
    }

    function fmtViews(n) {
        if (!n) return '';
        if (n >= 1e6) return (n / 1e6).toFixed(1) + 'M views';
        if (n >= 1e3) return (n / 1e3).toFixed(0) + 'K views';
        return n + ' views';
    }

    function videoCard(v, opts = {}) {
        const card = document.createElement('div');
        card.className = 'card focusable';
        card.tabIndex = 0;
        card.dataset.videoId = v.id;

        const img = document.createElement('img');
        img.className = 'card-thumb';
        img.loading = 'lazy';
        img.src = v.thumb;
        card.appendChild(img);

        if (opts.progress != null) {
            const bar = document.createElement('div');
            bar.className = 'watched-bar';
            const fill = document.createElement('div');
            fill.className = 'watched-fill';
            fill.style.width = Math.round(Math.min(1, Math.max(0, opts.progress)) * 100) + '%';
            bar.appendChild(fill);
            card.appendChild(bar);
        }

        const info = document.createElement('div');
        info.className = 'card-info';
        const title = document.createElement('div');
        title.className = 'card-title';
        title.textContent = v.title;
        info.appendChild(title);
        const sub = document.createElement('div');
        sub.className = 'card-sub';
        sub.textContent = opts.sub != null ? opts.sub
            : [v.author, v.publishedText, fmtViews(v.viewCount)].filter(Boolean).join(' · ');
        info.appendChild(sub);
        card.appendChild(info);
        return card;
    }

    function channelCard(ch) {
        const card = document.createElement('div');
        card.className = 'card channel focusable';
        card.tabIndex = 0;
        card.dataset.channelId = ch.id;
        const img = document.createElement('img');
        img.className = 'avatar';
        img.loading = 'lazy';
        img.src = ch.avatar;
        img.alt = '';
        card.appendChild(img);
        const t = document.createElement('div');
        t.className = 'card-title';
        t.textContent = ch.name;
        card.appendChild(t);
        return card;
    }

    function buildRail(titleText, items, render) {
        const rail = document.createElement('div');
        rail.className = 'rail';
        const h = document.createElement('h2');
        h.className = 'rail-title';
        h.textContent = titleText;
        rail.appendChild(h);
        const row = document.createElement('div');
        row.className = 'rail-row';
        for (const item of items) row.appendChild(render(item));
        rail.appendChild(row);
        return rail;
    }

    function emptyNote(text) {
        const d = document.createElement('div');
        d.className = 'empty-note';
        d.textContent = text;
        return d;
    }

    window.OTV.ui = { fmtTime, fmtViews, videoCard, channelCard, buildRail, emptyNote };
})();
