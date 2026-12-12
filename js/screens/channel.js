/* OpenTube TV — Channel screen: a channel's videos. */
(function () {
    const { invidious, toCard } = window.OTV;
    const { videoCard, emptyNote } = window.OTV.ui;
    const { navigate } = window.OTV.shell;

    const channelScreen = {
        id: 'channel',

        async activate(params) {
            const el = document.getElementById('screen-channel');
            const channelId = params && params.channelId;
            if (!channelId) return;
            el.innerHTML = '';
            const title = document.createElement('div');
            title.className = 'screen-title';
            title.textContent = params.name || '';
            el.appendChild(title);
            const note = document.createElement('div');
            note.className = 'spinner-note';
            note.textContent = 'Loading videos…';
            el.appendChild(note);
            try {
                const videos = await invidious.channelVideos(channelId, 'newest');
                el.innerHTML = '';
                if (!videos || !videos.length) { el.appendChild(emptyNote('No videos found')); return; }
                el.appendChild(title);
                const grid = document.createElement('div');
                grid.className = 'grid';
                for (const v of videos.slice(0, 40).map(toCard)) {
                    const card = videoCard(v);
                    card.addEventListener('click', () => navigate('player', { videoId: v.id }));
                    grid.appendChild(card);
                }
                el.appendChild(grid);
            } catch (e) {
                el.innerHTML = '';
                el.appendChild(title);
                el.appendChild(emptyNote('Could not load channel: ' + (e.message || e)));
            }
        },

        deactivate() {},
        onMediaKey() {},
    };

    window.OTV.screens.channel = channelScreen;
})();
