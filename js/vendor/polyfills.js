/* Minimal Chromium 85 polyfills needed by shaka-player.
 * (Same two gaps bridge.js proved necessary on the Tizen 6.5 webview.) */

// Promise.withResolvers (Chrome 119+)
if (typeof Promise.withResolvers !== 'function') {
    Promise.withResolvers = function () {
        var resolve, reject;
        var promise = new Promise(function (res, rej) { resolve = res; reject = rej; });
        return { promise: promise, resolve: resolve, reject: reject };
    };
}

// Intl.Segmenter (Chrome 87+) — shaka's text path calls .segment(s).containing(i)
if (typeof Intl.Segmenter !== 'function') {
    Intl.Segmenter = function (locale, options) {
        var granularity = (options && options.granularity) || 'grapheme';
        function seg(str) {
            var parts;
            if (granularity === 'word') {
                parts = String(str).match(/\s+|[^\s]+/g) || [];
            } else {
                parts = Array.from(String(str));
            }
            var segments = [];
            var index = 0;
            for (var i = 0; i < parts.length; i++) {
                var s = parts[i];
                segments.push({ segment: s, index: index, input: String(str) });
                index += s.length;
            }
            segments.containing = function (i) {
                for (var j = segments.length - 1; j >= 0; j--) {
                    if (segments[j].index <= i) return segments[j];
                }
                return { segment: '', index: 0, input: String(str) };
            };
            return segments;
        }
        return { segment: seg, resolvedOptions: function () { return { locale: locale, granularity: granularity }; } };
    };
}
