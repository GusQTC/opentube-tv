/* OpenTube TV — boot. */

import { loadSettings, KEYS } from './config.js';
import { sync } from './api/sync.js';
import { invidious } from './api/invidious.js';
import { registerScreen, navigate, splashStatus, revealApp, registerTvKeys, buildTopNav } from './shell.js';
import { homeScreen } from './screens/home.js';
import { subscriptionsScreen } from './screens/subscriptions.js';
import { searchScreen } from './screens/search.js';
import { channelScreen } from './screens/channel.js';
import { settingsScreen } from './screens/settings.js';
import { playerScreen } from './screens/player.js';

registerScreen('home', homeScreen);
registerScreen('subscriptions', subscriptionsScreen);
registerScreen('search', searchScreen);
registerScreen('channel', channelScreen);
registerScreen('settings', settingsScreen);
registerScreen('player', playerScreen);

registerTvKeys();
buildTopNav();

async function warmCaches() {
    splashStatus('Decrypting your subscriptions…');
    const subs = await sync.decryptCollection('subscriptions');
    if (subs.data) localStorage.setItem(KEYS.subscriptions, JSON.stringify(subs.data));

    splashStatus('Loading watch history…');
    const hist = await sync.decryptCollection('history');
    if (hist.data) localStorage.setItem(KEYS.history, JSON.stringify(hist.data));
}

async function boot() {
    if (window.otvLog) window.otvLog('boot: start');
    const s = loadSettings();
    sync.configure(s.syncUrl, localStorage.getItem(KEYS.jwt));
    invidious.configure(s.apiBase);

    const revealTimer = setTimeout(() => revealApp(), 10000);   // never hang on the splash

    const jwt = localStorage.getItem(KEYS.jwt);
    if (!jwt) {
        if (window.otvLog) window.otvLog('boot: no jwt -> settings');
        clearTimeout(revealTimer);
        splashStatus('Sign in to your sync server');
        revealApp();
        navigate('settings');
        return;
    }

    try {
        await sync.loadManifest();          // validates the JWT
        if (window.otvLog) window.otvLog('boot: jwt ok');
        await warmCaches();
        if (window.otvLog) window.otvLog('boot: caches warm');
        clearTimeout(revealTimer);
        revealApp();
        navigate('home');
        if (window.otvLog) window.otvLog('boot: home');
    } catch (e) {
        if (window.otvReport) window.otvReport('boot failed: ' + (e.message || e));
        clearTimeout(revealTimer);
        splashStatus('Connection problem: ' + (e.message || e));
        revealApp();
        navigate(e.status === 401 ? 'settings' : 'home');
    }
}

boot();
