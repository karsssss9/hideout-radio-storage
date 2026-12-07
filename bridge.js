(function () {
    'use strict';

    const profileKey = 'hideout-radio.profile.v1';
    const tokenKey = 'hideout-radio.bridge-token.v1';
    const prefix = 'HDR1:';
    const chunkSize = 480;
    const maxSize = 8192;
    const maxParts = Math.ceil(maxSize / chunkSize);
    let token;
    let readParts = [];
    let writeParts = [];
    let writeCount = 0;

    function title(message) {
        document.title = prefix + JSON.stringify(message);
    }

    function validProfile(text) {
        if (typeof text !== 'string' || text.length > maxSize) return false;
        try {
            const value = JSON.parse(text);
            return value && value.version === 1 && value.heroes &&
                typeof value.heroes === 'object' && !Array.isArray(value.heroes);
        } catch (error) {
            return false;
        }
    }

    function handle(request) {
        if (request.token !== token) throw new Error('unauthorized');

        if (request.op === 'load') {
            const raw = localStorage.getItem(profileKey);
            if (raw !== null && !validProfile(raw)) throw new Error('invalid-profile');
            readParts = raw ? raw.match(new RegExp(`[\\s\\S]{1,${chunkSize}}`, 'g')) : [];
            return { count: readParts.length };
        }
        if (request.op === 'read') {
            if (!Number.isInteger(request.index) || typeof readParts[request.index] !== 'string') {
                throw new Error('invalid-chunk');
            }
            return { index: request.index, part: readParts[request.index] };
        }
        if (request.op !== 'write') throw new Error('unknown-operation');

        if (!Number.isInteger(request.index) || !Number.isInteger(request.count) ||
            request.count < 1 || request.count > maxParts || request.index < 0 ||
            request.index >= request.count || typeof request.part !== 'string' ||
            !request.part.length || request.part.length > chunkSize) throw new Error('invalid-chunk');
        if (request.index === 0) {
            writeParts = [];
            writeCount = request.count;
        }
        if (request.count !== writeCount || request.index !== writeParts.length) throw new Error('invalid-order');
        writeParts.push(request.part);
        if (writeParts.length === writeCount) {
            const profile = writeParts.join('');
            writeParts = [];
            writeCount = 0;
            if (!validProfile(profile)) throw new Error('invalid-profile');
            localStorage.setItem(profileKey, profile);
        }
        return { index: request.index };
    }

    function onRequest() {
        if (!location.hash.startsWith('#hr=')) return;
        let request;
        try { request = JSON.parse(decodeURIComponent(location.hash.slice(4))); }
        catch (error) { return; }
        if (!request || typeof request.id !== 'string' || !/^[a-z0-9-]{1,40}$/.test(request.id)) return;
        try {
            title({ id: request.id, ok: true, ...handle(request) });
        } catch (error) {
            title({ id: request.id, ok: false });
        }
    }

    try {
        token = localStorage.getItem(tokenKey);
        if (!token || !/^[a-f0-9]{32}$/.test(token)) {
            const bytes = crypto.getRandomValues(new Uint8Array(16));
            token = Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');
            localStorage.setItem(tokenKey, token);
        }
        // A fragment in the initial navigation must never replay an old write.
        addEventListener('hashchange', onRequest);
        title({ op: 'ready', token });
    } catch (error) {
        title({ op: 'unavailable' });
    }

    if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => {});
}());
