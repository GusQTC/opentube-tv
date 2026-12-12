/* OpenTube TV — application shell.
 * Owns: top nav, destination switching, Back stack, remote key registration,
 * splash reveal. Screens own their internal focus. */

import { toast } from './toast.js';

const DESTINATIONS = ['home', 'subscriptions', 'search', 'settings'];

const screenEls = {};
for (const d of ['home', 'subscriptions', 'search', 'channel', 'settings']) {
    screenEls[d] = document.getElementById('screen-' + d);
}

const controllers = {};   // id -> { activate(params), deactivate(), id }

let current = null;       // active destination id
let stack = [];           // back stack of {id, params, focus}

export function registerScreen(id, controller) {
    controllers[id] = controller;
}

function setActive(id) {
    for (const k in screenEls) screenEls[k].classList.toggle('hidden', k !== id);
    document.querySelectorAll('.topnav-item').forEach(el => {
        el.classList.toggle('active', el.dataset.dest === id);
    });
}

export function navigate(id, params, { replace = false } = {}) {
    if (current && current !== id) {
        stack.push({ id: current, params: null, focus: document.activeElement });
        try { controllers[current].deactivate && controllers[current].deactivate(); } catch (e) { /* noop */ }
    }
    current = id;
    setActive(id);
    const c = controllers[id];
    if (c) {
        Promise.resolve(c.activate(params)).catch(e => {
            console.error('activate failed', id, e);
            toast('Failed to open: ' + (e.message || id));
        });
    }
}

function focusFirst(el) {
    if (!el || el === document.body) {
        const areas = document.body.focusableAreas ? document.body.focusableAreas({ mode: 'all' }) : [];
        if (areas && areas.length) areas[0].focus();
        return;
    }
    el.focus();
}

export function goBack() {
    // 1) let the active screen handle Back first (dialogs, overlays)
    const c = controllers[current];
    if (c && c.onBack && c.onBack()) return true;

    // 2) pop the stack
    const prev = stack.pop();
    if (prev) {
        current = prev.id;
        setActive(current);
        const pc = controllers[current];
        if (pc) {
            Promise.resolve(pc.activate(prev.params, { restoring: true })).catch(() => {});
        }
        setTimeout(() => focusFirst(prev.focus), 50);
        return true;
    }

    // 3) at root: confirm exit
    if (!exitConfirmVisible) { showExitConfirm(); return true; }
    return false;
}

/* ---------- exit confirm (Back at app root) ---------- */

let exitConfirmVisible = false;
function showExitConfirm() {
    exitConfirmVisible = true;
    toast('Press Back again to exit OpenTube TV');
    setTimeout(() => { exitConfirmVisible = false; }, 3000);
}

/* ---------- remote keys ---------- */

function registerTvKeys() {
    try {
        if (typeof tizen === 'undefined' || !tizen.tvinputdevice) return;
        ['MediaPlayPause', 'MediaPlay', 'MediaPause', 'MediaStop',
         'MediaFastForward', 'MediaRewind'].forEach(k => tizen.tvinputdevice.registerKey(k));
    } catch (e) { console.warn('tvinputdevice unavailable', e); }
}

const KEY_BACK = [10009, 461];
const KEY_PLAY = [415, 10252, 250];
const KEY_PAUSE = [19, 10253];
const KEY_STOP = [413];
const KEY_FF = [417, 10247];
const KEY_REW = [412, 10248];

window.addEventListener('keydown', (e) => {
    const code = e.keyCode;
    if (KEY_BACK.includes(code) || e.key === 'GoBack' || e.key === 'BrowserBack') {
        e.preventDefault();
        goBack();
        return;
    }
    const c = controllers[current];
    if (current === 'player') {
        // the player is chromeless: arrows/OK drive playback, not focus
        const dirs = { 37: 'left', 39: 'right', 38: 'up', 40: 'down' };
        if (dirs[code]) {
            e.preventDefault();
            c.onDirection(dirs[code]);
            return;
        }
        if (code === 13) {
            e.preventDefault();
            c.onDirection('ok');
            return;
        }
        return;   // media keys fall through to the handler below
    }
    if (!c || !c.onMediaKey) return;
    if (KEY_PLAY.includes(code)) { e.preventDefault(); c.onMediaKey('play'); }
    else if (KEY_PAUSE.includes(code)) { e.preventDefault(); c.onMediaKey('pause'); }
    else if (KEY_STOP.includes(code)) { e.preventDefault(); c.onMediaKey('stop'); }
    else if (KEY_FF.includes(code)) { e.preventDefault(); c.onMediaKey('ff'); }
    else if (KEY_REW.includes(code)) { e.preventDefault(); c.onMediaKey('rew'); }
}, true);

/* ---------- top nav ---------- */

export function buildTopNav(activeDefault) {
    const nav = document.getElementById('topnav');
    nav.innerHTML = '';
    for (const d of DESTINATIONS) {
        const el = document.createElement('div');
        el.className = 'topnav-item focusable';
        el.tabIndex = 0;
        el.dataset.dest = d;
        el.textContent = d[0].toUpperCase() + d.slice(1);
        el.addEventListener('click', () => navigate(d));
        nav.appendChild(el);
    }
}

/* ---------- clock ---------- */

function tickClock() {
    const el = document.getElementById('topbar-clock');
    if (el) el.textContent = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}
setInterval(tickClock, 20000);
tickClock();

/* ---------- splash ---------- */

export function splashStatus(text) {
    const el = document.getElementById('splash-status');
    if (el) el.textContent = text;
}

export function revealApp() {
    document.getElementById('splash').classList.add('hidden');
    document.getElementById('topbar').classList.remove('hidden');
}

export { registerTvKeys, screenEls };
