/* OpenTube TV — sync-server client with client-side E2E decryption.
 * See docs/references.md for the wire format. */
(function () {
    const PBKDF2_ITERATIONS = 600000;

    function b64ToBytes(b64) {
        const bin = atob(b64.replace(/-/g, '+').replace(/_/g, '/'));
        const out = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
        return out;
    }

    function bytesToB64(bytes) {
        let s = '';
        const u = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
        for (let i = 0; i < u.length; i++) s += String.fromCharCode(u[i]);
        return btoa(s);
    }

    class SyncApi {
        constructor() {
            this.baseUrl = null;
            this.jwt = null;
        }

        configure(baseUrl, jwt) {
            this.baseUrl = baseUrl.replace(/\/+$/, '');
            this.jwt = jwt || null;
        }

        async _fetch(path, opts = {}) {
            const headers = Object.assign({ 'Content-Type': 'application/json' }, opts.headers || {});
            if (this.jwt) headers.Authorization = this.jwt;
            const res = await fetch(this.baseUrl + path, {
                method: opts.method || 'GET',
                headers,
                body: opts.body ? JSON.stringify(opts.body) : undefined,
            });
            if (!res.ok) {
                let detail = '';
                try { detail = (await res.text()).slice(0, 120); } catch (e) { /* noop */ }
                const err = new Error(`sync ${res.status} ${path} ${detail}`);
                err.status = res.status;
                throw err;
            }
            return res.json();
        }

        async login(baseUrl, name, password) {
            this.baseUrl = baseUrl.replace(/\/+$/, '');
            const res = await this._fetch('/v1/account/login', { method: 'POST', body: { name, password } });
            this.jwt = res.jwt;
            return res.jwt;
        }

        async loadManifest() {
            return this._fetch('/v1/encrypted_sync');
        }

        async fetchCollection(name) {
            const res = await this._fetch('/v1/encrypted_sync/' + encodeURIComponent(name));
            return { revision: res.revision, payload: res.payload };
        }

        // ---------- E2E ----------

        async _deriveKey(passphrase, saltBytes) {
            const material = await crypto.subtle.importKey(
                'raw', new TextEncoder().encode(passphrase), 'PBKDF2', false, ['deriveKey']);
            return crypto.subtle.deriveKey(
                { name: 'PBKDF2', hash: 'SHA-256', iterations: PBKDF2_ITERATIONS, salt: saltBytes },
                material,
                { name: 'AES-GCM', length: 256 },
                true,
                ['encrypt', 'decrypt']);
        }

        async preparePrivacyKey(payload, passphrase) {
            let saltBytes;
            if (payload) {
                saltBytes = b64ToBytes(JSON.parse(payload).kdf.salt);
            } else {
                saltBytes = crypto.getRandomValues(new Uint8Array(16));
            }
            const key = await this._deriveKey(passphrase, saltBytes);
            if (payload) {
                await this._decryptPayload(payload, key, 'collection:subscriptions', true);
            }
            const raw = await crypto.subtle.exportKey('raw', key);
            return { key: bytesToB64(new Uint8Array(raw)), salt: bytesToB64(saltBytes) };
        }

        async _importKey(rawB64) {
            return crypto.subtle.importKey('raw', b64ToBytes(rawB64), { name: 'AES-GCM' }, false, ['decrypt']);
        }

        async _decryptPayload(payload, key, context, allowLegacy = false) {
            const env = JSON.parse(payload);
            const unbound = env.version === 1;
            const aad = new TextEncoder().encode(
                unbound ? 'OpenTubeX encrypted sync v1'
                        : `OpenTubeX encrypted sync v2\n${context}`);
            let pt;
            try {
                pt = new Uint8Array(await crypto.subtle.decrypt(
                    { name: 'AES-GCM', iv: b64ToBytes(env.cipher.iv), additionalData: aad },
                    key,
                    b64ToBytes(env.ciphertext)));
            } catch (e) {
                const err = new Error('wrong passphrase or corrupt payload');
                err.wrongPassphrase = true;
                throw err;
            }
            let docBytes = pt;
            if (env.compression) {
                const n = new DataView(pt.buffer, pt.byteOffset, 4).getUint32(0);
                if (n <= 0 || n > pt.length - 4) throw new Error('bad gzip length');
                docBytes = new Uint8Array(await new Response(
                    new Blob([pt.slice(4, 4 + n)]).stream().pipeThrough(new DecompressionStream('gzip'))
                ).arrayBuffer());
            }
            const document = JSON.parse(new TextDecoder().decode(docBytes));
            if (allowLegacy && unbound && !('data' in document)) return document;
            return document.data;
        }

        async decryptCollection(name, opts = {}) {
            const { revision, payload } = await this.fetchCollection(name);
            if (!payload) return { revision, data: null };
            const KEYS = window.OTV.config.KEYS;
            let keyB64 = localStorage.getItem(KEYS.privacyKey);
            if (opts.refreshKey && keyB64) keyB64 = null;
            let data;
            try {
                const key = keyB64
                    ? await this._importKey(keyB64)
                    : await this._deriveKey(opts.passphrase, b64ToBytes(JSON.parse(payload).kdf.salt));
                data = await this._decryptPayload(payload, key, 'collection:' + name, name === 'subscriptions');
                if (!keyB64) {
                    const raw = await crypto.subtle.exportKey('raw', key);
                    localStorage.setItem(KEYS.privacyKey, bytesToB64(new Uint8Array(raw)));
                    localStorage.setItem(KEYS.privacySalt, JSON.parse(payload).kdf.salt);
                }
            } catch (e) {
                if (e.wrongPassphrase && keyB64) {
                    if (!opts.passphrase) { e.needsPassphrase = true; throw e; }
                    const key = await this._deriveKey(opts.passphrase, b64ToBytes(JSON.parse(payload).kdf.salt));
                    data = await this._decryptPayload(payload, key, 'collection:' + name, name === 'subscriptions');
                    const raw = await crypto.subtle.exportKey('raw', key);
                    localStorage.setItem(KEYS.privacyKey, bytesToB64(new Uint8Array(raw)));
                } else {
                    throw e;
                }
            }
            return { revision, data };
        }
    }

    window.OTV.sync = new SyncApi();
})();
