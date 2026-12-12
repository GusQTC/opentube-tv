/* OpenTube TV — Search screen (system IME via a real <input>). */
(function () {
    const { invidious, toCard } = window.OTV;
    const { videoCard, emptyNote } = window.OTV.ui;
    const { navigate } = window.OTV.shell;

    const searchScreen = {
        id: 'search',

        async activate() {
            const el = document.getElementById('screen-search');
            if (el.querySelector('.search-box')) return;
            el.innerHTML = '';

            const input = document.createElement('input');
            input.className = 'search-box focusable';
            input.type = 'text';
            input.placeholder = 'Search YouTube…';
            input.enterKeyHint = 'search';
            el.appendChild(input);

            const results = document.createElement('div');
            results.className = 'grid';
            el.appendChild(results);

            let seq = 0;
            const run = async () => {
                const q = input.value.trim();
                if (q.length < 2) return;
                const mySeq = ++seq;
                results.innerHTML = '';
                const note = document.createElement('div');
                note.className = 'spinner-note';
                note.textContent = 'Searching…';
                el.appendChild(note);
                try {
                    const res = await invidious.search(q);
                    if (mySeq !== seq) return;
                    note.remove();
                    results.innerHTML = '';
                    if (!res.length) { results.appendChild(emptyNote('No results')); return; }
                    for (const v of res.slice(0, 30).map(toCard)) {
                        const card = videoCard(v);
                        card.addEventListener('click', () => navigate('player', { videoId: v.id }));
                        results.appendChild(card);
                    }
                } catch (e) {
                    if (mySeq !== seq) return;
                    note.textContent = 'Search failed: ' + (e.message || e);
                }
            };
            input.addEventListener('change', run);
            input.addEventListener('keydown', (e) => {
                if (e.key === 'Enter' || e.keyCode === 13) { e.preventDefault(); run(); }
            });
            el.appendChild(emptyNote('Press OK on the field to open the keyboard'));
        },

        deactivate() {},
        onMediaKey() {},
    };

    window.OTV.screens.search = searchScreen;
})();
