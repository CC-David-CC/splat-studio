// SuperSplat 3 no longer needs its old service worker and versioned caches.
// A WebOS window shares its origin with the desktop and leaves ownership there.
const embedded = new URLSearchParams(globalThis.location.search).has('webos');
if (!embedded) {
    navigator.serviceWorker?.getRegistrations().then((registrations) => {
        registrations.forEach((registration) => registration.unregister());
    });
    globalThis.caches?.keys().then((keys) => {
        for (const key of keys) {
            if (key.startsWith('superSplat-v')) globalThis.caches.delete(key);
        }
    });
}

// Protect an unopened editor from browser navigation on file drops.
for (const type of ['dragover', 'drop']) {
    globalThis.addEventListener(type, (event) => {
        if (event.dataTransfer?.types.includes('Files')) event.preventDefault();
    });
}
