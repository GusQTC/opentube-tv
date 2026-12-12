/* OpenTube TV — toast notifications. */
(function () {
    let timer = null;
    function toast(text, ms = 2600) {
        const el = document.getElementById('toast');
        el.textContent = text;
        el.classList.remove('hidden');
        clearTimeout(timer);
        timer = setTimeout(() => el.classList.add('hidden'), ms);
    }
    window.OTV.toast = toast;
})();
