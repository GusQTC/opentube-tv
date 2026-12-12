/* OpenTube TV — Invidious API (behind the OpenTubeX web origin). */

class InvidiousApi {
    constructor() { this.base = null; }

    configure(base) { this.base = base.replace(/\/+$/, ''); }

    async _get(path) {
        const res = await fetch(this.base + path, { headers: { 'Accept': 'application/json' } });
        if (!res.ok) throw new Error(`invidious ${res.status} ${path}`);
        return res.json();
    }

    search(q, page = 1) {
        return this._get(`/api/v1/search?q=${encodeURIComponent(q)}&page=${page}&type=video`);
    }

    trending(region = 'BR') {
        return this._get(`/api/v1/trending?region=${region}`);
    }

    video(id) {
        return this._get(`/api/v1/videos/${encodeURIComponent(id)}`);
    }

    channelVideos(channelId, sort = 'newest') {
        return this._get(`/api/v1/channels/${encodeURIComponent(channelId)}/videos?sort_by=${sort}`);
    }

    channel(channelId) {
        return this._get(`/api/v1/channels/${encodeURIComponent(channelId)}`);
    }

    dashManifestUrl(videoId) {
        return `${this.base}/api/manifest/dash/id/${encodeURIComponent(videoId)}`;
    }

    /** progressive fallback (itag 18 = 360p mp4) */
    progressiveUrl(videoId) {
        return `${this.base}/latest_version?id=${encodeURIComponent(videoId)}&itag=18&local=true`;
    }
}

export const invidious = new InvidiousApi();

/* Normalise an invidious video object (search result / trending / channel video)
 * into our card model. Search results and channel videos use slightly different
 * field names — handle both. */
export function toCard(v) {
    return {
        id: v.videoId,
        title: v.title || '',
        author: v.author || (v.uploader && v.uploader.name) || '',
        authorId: v.authorId || (v.uploader && v.uploader.id) || '',
        lengthSeconds: v.lengthSeconds || v.duration || 0,
        publishedText: v.publishedText || v.published || '',
        viewCount: v.viewCount || 0,
        thumb: v.videoThumbnails
            ? (v.videoThumbnails.find(t => t.quality === 'medium') || v.videoThumbnails[0]).url
            : `https://i.ytimg.com/vi/${v.videoId || v.id}/mqdefault.jpg`,
    };
}
