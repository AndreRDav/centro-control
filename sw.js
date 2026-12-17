// Service Worker para Centro de Control PWA
// Gestiona el ciclo de vida, caché offline y notificación de actualizaciones instantáneas
const CACHE_NAME = 'centro-control-v3.1.0-ad15c681';
const ASSETS_TO_CACHE = [
  './',
  './index.html',
  './platform-bridge.js',
  './state-sync.js',
  './widgets-registry.js',
  './polymorphic-cards.js',
  './workspaces.js',
  './grid-engine.js',
  './metrics-engine.js',
  './analytics-charts.js',
  './lists-calendar.js',
  './finance-module.js',
  './ai-bridge.js',
  './app.js',
  './manifest.json',
  './icon-192.png',
  './icon-512.png',
  './apple-touch-icon.png',
  // __VITE_COMPILED_ASSETS__
  './assets/apple-touch-icon-b25xu-DT.png',
  './assets/icon-192-Bovvj0sF.png',
  './assets/index-CVnA4tt4.js',
  './assets/index-D3ZAf_w8.css',
  './assets/jetbrains-mono-cyrillic-400-normal-BEIGL1Tu.woff2',
  './assets/jetbrains-mono-cyrillic-400-normal-ugxPyKxw.woff',
  './assets/jetbrains-mono-cyrillic-500-normal-DJqRU3vO.woff',
  './assets/jetbrains-mono-cyrillic-500-normal-DmUKJPL_.woff2',
  './assets/jetbrains-mono-cyrillic-600-normal-8K4wrrwR.woff',
  './assets/jetbrains-mono-cyrillic-600-normal-EVf6-Yzo.woff2',
  './assets/jetbrains-mono-cyrillic-700-normal-BWTpRfYl.woff2',
  './assets/jetbrains-mono-cyrillic-700-normal-CEoEElIJ.woff',
  './assets/jetbrains-mono-cyrillic-800-normal-B6A7wovd.woff',
  './assets/jetbrains-mono-cyrillic-800-normal-ByBGbHIv.woff2',
  './assets/jetbrains-mono-cyrillic-ext-400-normal-Bh0R7Dhr.woff',
  './assets/jetbrains-mono-cyrillic-ext-400-normal-C_uLvvQ5.woff2',
  './assets/jetbrains-mono-cyrillic-ext-500-normal-C9ShMxGR.woff2',
  './assets/jetbrains-mono-cyrillic-ext-500-normal-CEVyPk4Y.woff',
  './assets/jetbrains-mono-cyrillic-ext-600-normal-DVvC-yKp.woff',
  './assets/jetbrains-mono-cyrillic-ext-600-normal-Dj6eZy5f.woff2',
  './assets/jetbrains-mono-cyrillic-ext-700-normal-D6iG63UR.woff2',
  './assets/jetbrains-mono-cyrillic-ext-700-normal-iEXTdOVf.woff',
  './assets/jetbrains-mono-cyrillic-ext-800-normal-DAxANmC2.woff2',
  './assets/jetbrains-mono-cyrillic-ext-800-normal-Dhn3VQNE.woff',
  './assets/jetbrains-mono-greek-400-normal-B9oWc5Lo.woff',
  './assets/jetbrains-mono-greek-400-normal-C190GLew.woff2',
  './assets/jetbrains-mono-greek-500-normal-D7SFKleX.woff',
  './assets/jetbrains-mono-greek-500-normal-JpySY46c.woff2',
  './assets/jetbrains-mono-greek-600-normal-H7WoG9Et.woff2',
  './assets/jetbrains-mono-greek-600-normal-mc2nkWzM.woff',
  './assets/jetbrains-mono-greek-700-normal-C6CZE3T8.woff2',
  './assets/jetbrains-mono-greek-700-normal-DEigVDxa.woff',
  './assets/jetbrains-mono-greek-800-normal-CHF5NZ22.woff2',
  './assets/jetbrains-mono-greek-800-normal-kI_3BVxX.woff',
  './assets/jetbrains-mono-latin-400-normal-6-qcROiO.woff',
  './assets/jetbrains-mono-latin-400-normal-V6pRDFza.woff2',
  './assets/jetbrains-mono-latin-500-normal-BWZEU5yA.woff2',
  './assets/jetbrains-mono-latin-500-normal-CJOVTJB7.woff',
  './assets/jetbrains-mono-latin-600-normal-BfsvjouI.woff',
  './assets/jetbrains-mono-latin-600-normal-C8RAYTDA.woff2',
  './assets/jetbrains-mono-latin-700-normal-BYuf6tUa.woff2',
  './assets/jetbrains-mono-latin-700-normal-D3wTyLJW.woff',
  './assets/jetbrains-mono-latin-800-normal-D2mQHRMK.woff2',
  './assets/jetbrains-mono-latin-800-normal-Dj9qwObk.woff',
  './assets/jetbrains-mono-latin-ext-400-normal-Bc8Ftmh3.woff2',
  './assets/jetbrains-mono-latin-ext-400-normal-fXTG6kC5.woff',
  './assets/jetbrains-mono-latin-ext-500-normal-Cut-4mMH.woff2',
  './assets/jetbrains-mono-latin-ext-500-normal-ckzbgY84.woff',
  './assets/jetbrains-mono-latin-ext-600-normal-BfB_LPfz.woff2',
  './assets/jetbrains-mono-latin-ext-600-normal-DObL3zCW.woff',
  './assets/jetbrains-mono-latin-ext-700-normal-CZipNAKV.woff2',
  './assets/jetbrains-mono-latin-ext-700-normal-CxPITLHs.woff',
  './assets/jetbrains-mono-latin-ext-800-normal-BTI8MNNQ.woff',
  './assets/jetbrains-mono-latin-ext-800-normal-M9NLV9AA.woff2',
  './assets/jetbrains-mono-vietnamese-400-normal-ByoDsISC.woff2',
  './assets/jetbrains-mono-vietnamese-400-normal-CqNFfHCs.woff',
  './assets/jetbrains-mono-vietnamese-500-normal-BvH7FW2L.woff2',
  './assets/jetbrains-mono-vietnamese-500-normal-DNRqzVM1.woff',
  './assets/jetbrains-mono-vietnamese-600-normal-Dtizs43-.woff2',
  './assets/jetbrains-mono-vietnamese-600-normal-OWROknRo.woff',
  './assets/jetbrains-mono-vietnamese-700-normal-BDLVIk2r.woff',
  './assets/jetbrains-mono-vietnamese-700-normal-k5PzE07T.woff2',
  './assets/jetbrains-mono-vietnamese-800-normal-BYbabB8t.woff2',
  './assets/jetbrains-mono-vietnamese-800-normal-PNBZwIr4.woff',
  './assets/manifest-3jwXyjJu.json',
  './assets/playfair-display-cyrillic-600-italic-D0MPwuIc.woff',
  './assets/playfair-display-cyrillic-600-italic-DsJAm2wE.woff2',
  './assets/playfair-display-cyrillic-600-normal-DbWAkkgN.woff',
  './assets/playfair-display-cyrillic-600-normal-oLY6jnZ7.woff2',
  './assets/playfair-display-cyrillic-700-italic-Bs5sqlIY.woff',
  './assets/playfair-display-cyrillic-700-italic-DNZWWj68.woff2',
  './assets/playfair-display-cyrillic-700-normal-Dk1mTcxf.woff',
  './assets/playfair-display-cyrillic-700-normal-Dw3uKy19.woff2',
  './assets/playfair-display-cyrillic-800-normal-BNMG-Q7a.woff2',
  './assets/playfair-display-cyrillic-800-normal-Drcgs-AM.woff',
  './assets/playfair-display-cyrillic-900-normal-C8kZZFQC.woff2',
  './assets/playfair-display-cyrillic-900-normal-sDNg_-Xm.woff',
  './assets/playfair-display-latin-600-italic-BFV_U8S6.woff',
  './assets/playfair-display-latin-600-italic-Bvp5b4iR.woff2',
  './assets/playfair-display-latin-600-normal-CZLGqjJe.woff2',
  './assets/playfair-display-latin-600-normal-CxxueQ0Z.woff',
  './assets/playfair-display-latin-700-italic-CB566L-e.woff2',
  './assets/playfair-display-latin-700-italic-DgrU7w_p.woff',
  './assets/playfair-display-latin-700-normal-Bc_1Q1cG.woff',
  './assets/playfair-display-latin-700-normal-CuDiGg7c.woff2',
  './assets/playfair-display-latin-800-normal-D0Xz4t1K.woff',
  './assets/playfair-display-latin-800-normal-lwhkvH_6.woff2',
  './assets/playfair-display-latin-900-normal-DypQvTWf.woff',
  './assets/playfair-display-latin-900-normal-oSb7_CWx.woff2',
  './assets/playfair-display-latin-ext-600-italic-Bg2sus4m.woff2',
  './assets/playfair-display-latin-ext-600-italic-Bkjhfatk.woff',
  './assets/playfair-display-latin-ext-600-normal-BumBfC1v.woff',
  './assets/playfair-display-latin-ext-600-normal-CEjQclLc.woff2',
  './assets/playfair-display-latin-ext-700-italic-BF6mSdbu.woff',
  './assets/playfair-display-latin-ext-700-italic-DsMbH0-z.woff2',
  './assets/playfair-display-latin-ext-700-normal-C58ejOkc.woff2',
  './assets/playfair-display-latin-ext-700-normal-D5HUU8GT.woff',
  './assets/playfair-display-latin-ext-800-normal-DD7uHqs8.woff',
  './assets/playfair-display-latin-ext-800-normal-ZgHWgVpM.woff2',
  './assets/playfair-display-latin-ext-900-normal-Dl6M2jFN.woff',
  './assets/playfair-display-latin-ext-900-normal-wdRhZY-D.woff2',
  './assets/playfair-display-vietnamese-600-italic-CM5tQ_QU.woff2',
  './assets/playfair-display-vietnamese-600-italic-DzX7eaGQ.woff',
  './assets/playfair-display-vietnamese-600-normal-BPJkAZPN.woff',
  './assets/playfair-display-vietnamese-600-normal-ICsRR-qJ.woff2',
  './assets/playfair-display-vietnamese-700-italic-BhFv1_vq.woff2',
  './assets/playfair-display-vietnamese-700-italic-DIDyk811.woff',
  './assets/playfair-display-vietnamese-700-normal-CaKJSIny.woff2',
  './assets/playfair-display-vietnamese-700-normal-Cr1rw0mr.woff',
  './assets/playfair-display-vietnamese-800-normal-DQKEhsq9.woff',
  './assets/playfair-display-vietnamese-800-normal-eAF99_Jc.woff2',
  './assets/playfair-display-vietnamese-900-normal-dpsjWZtQ.woff',
  './assets/playfair-display-vietnamese-900-normal-wtaM1xIw.woff2',
  './assets/plus-jakarta-sans-cyrillic-ext-400-normal-CJkVxub1.woff2',
  './assets/plus-jakarta-sans-cyrillic-ext-400-normal-Dbdydbkh.woff',
  './assets/plus-jakarta-sans-cyrillic-ext-500-normal-B7C_nQD_.woff',
  './assets/plus-jakarta-sans-cyrillic-ext-500-normal-WMJmRWOr.woff2',
  './assets/plus-jakarta-sans-cyrillic-ext-600-normal-BtwufOTE.woff',
  './assets/plus-jakarta-sans-cyrillic-ext-600-normal-C5KBqx06.woff2',
  './assets/plus-jakarta-sans-cyrillic-ext-700-normal-iShZaXYX.woff2',
  './assets/plus-jakarta-sans-cyrillic-ext-700-normal-pWfpUei5.woff',
  './assets/plus-jakarta-sans-cyrillic-ext-800-normal-DyqSzs2i.woff2',
  './assets/plus-jakarta-sans-cyrillic-ext-800-normal-lQKgVBUR.woff',
  './assets/plus-jakarta-sans-latin-400-normal-BDKaGhyp.woff',
  './assets/plus-jakarta-sans-latin-400-normal-Dhut76fR.woff2',
  './assets/plus-jakarta-sans-latin-500-normal-Bf-nb4oT.woff2',
  './assets/plus-jakarta-sans-latin-500-normal-DYtqi0QS.woff',
  './assets/plus-jakarta-sans-latin-600-normal-BR_Ojra4.woff',
  './assets/plus-jakarta-sans-latin-600-normal-DLTa1BUW.woff2',
  './assets/plus-jakarta-sans-latin-700-normal-CfpNZvy6.woff2',
  './assets/plus-jakarta-sans-latin-700-normal-DqEcQeE5.woff',
  './assets/plus-jakarta-sans-latin-800-normal-BRNHt2w0.woff',
  './assets/plus-jakarta-sans-latin-800-normal-CusIZhrK.woff2',
  './assets/plus-jakarta-sans-latin-ext-400-normal-2ppkqaOR.woff',
  './assets/plus-jakarta-sans-latin-ext-400-normal-D127hM_v.woff2',
  './assets/plus-jakarta-sans-latin-ext-500-normal-9VZagAe1.woff2',
  './assets/plus-jakarta-sans-latin-ext-500-normal-CqEEAICU.woff',
  './assets/plus-jakarta-sans-latin-ext-600-normal-B0WRRYJ1.woff',
  './assets/plus-jakarta-sans-latin-ext-600-normal-DQgPU_Cg.woff2',
  './assets/plus-jakarta-sans-latin-ext-700-normal-8-d-IyIQ.woff',
  './assets/plus-jakarta-sans-latin-ext-700-normal-BajbvANd.woff2',
  './assets/plus-jakarta-sans-latin-ext-800-normal-B6BjB2Ju.woff2',
  './assets/plus-jakarta-sans-latin-ext-800-normal-BPkb-LBK.woff',
  './assets/plus-jakarta-sans-vietnamese-400-normal-B8TCSmUq.woff',
  './assets/plus-jakarta-sans-vietnamese-400-normal-Cg2kxhWu.woff2',
  './assets/plus-jakarta-sans-vietnamese-500-normal-CvE5C8T-.woff',
  './assets/plus-jakarta-sans-vietnamese-500-normal-DiU8zqi-.woff2',
  './assets/plus-jakarta-sans-vietnamese-600-normal-5YsyKbU1.woff',
  './assets/plus-jakarta-sans-vietnamese-600-normal-Y4VTTRme.woff2',
  './assets/plus-jakarta-sans-vietnamese-700-normal-BCh_uG_5.woff',
  './assets/plus-jakarta-sans-vietnamese-700-normal-CV6qDkkj.woff2',
  './assets/plus-jakarta-sans-vietnamese-800-normal-BkoGl_sr.woff',
  './assets/plus-jakarta-sans-vietnamese-800-normal-CxbopLd3.woff2',
  './assets/web-359i98Wm.js',
  './assets/web-BHrX2EqG.js',
  './assets/web-C7BHWBdC.js',
  './assets/web-CNkA6JVh.js',
  './assets/web-D2lUGW01.js',
  './assets/web-Dw35E3mk.js',
  './assets/web-FazUybKZ.js',
  // __END_VITE_COMPILED_ASSETS__
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(ASSETS_TO_CACHE).catch((err) => {
        console.warn('Algunos recursos externos no pudieron ser pre-cacheados:', err);
      });
    }).then(() => self.skipWaiting())
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys.map((key) => {
          if (key !== CACHE_NAME) {
            console.log('Limpiando caché antigua:', key);
            return caches.delete(key);
          }
        })
      );
    }).then(() => self.clients.claim()).then(() => {
      return self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientsList) => {
        clientsList.forEach((client) => {
          try {
            client.postMessage({ type: 'SW_ACTIVATED', cacheName: CACHE_NAME });
          } catch (_) {}
        });
      });
    })
  );
});

// Estrategia Network First estricta para archivos HTML y scripts esenciales (con cache-control no-cache)
self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  // Nunca servir sw.js desde caché para garantizar detección instantánea de actualizaciones
  if (url.origin === location.origin && url.pathname.endsWith('/sw.js')) {
    return;
  }

  // Si es la página principal HTML o navegación
  if (req.mode === 'navigate' || req.headers.get('accept')?.includes('text/html')) {
    event.respondWith(
      fetch(req, { cache: 'no-cache' })
        .then((networkRes) => {
          if (networkRes && networkRes.status === 200) {
            const resClone = networkRes.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(req, resClone));
          }
          return networkRes;
        })
        .catch(() => caches.match('./index.html') || caches.match('./'))
    );
    return;
  }

  // Activos compilados por Vite con hash inmutable (CSS, fuentes locales .woff2, entry JS): Cache First
  if (url.origin === location.origin && url.pathname.includes('/assets/')) {
    event.respondWith(
      caches.match(req).then((cachedRes) => {
        return cachedRes || fetch(req).then((networkRes) => {
          if (networkRes && networkRes.status === 200) {
            const resClone = networkRes.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(req, resClone));
          }
          return networkRes;
        });
      })
    );
    return;
  }

  // Para scripts y manifiestos propios de la aplicación: Network First para reflejar cambios al instante
  if (url.origin === location.origin && (url.pathname.endsWith('.js') || url.pathname.endsWith('.css') || url.pathname.endsWith('.json'))) {
    event.respondWith(
      fetch(req, { cache: 'no-cache' })
        .then((networkRes) => {
          if (networkRes && networkRes.status === 200) {
            const resClone = networkRes.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(req, resClone));
          }
          return networkRes;
        })
        .catch(() => caches.match(req, { ignoreSearch: true }))
    );
    return;
  }

  // Para otros recursos estáticos: Cache First con fallback a Red
  event.respondWith(
    caches.match(req).then((cachedRes) => {
      return cachedRes || fetch(req).then((networkRes) => {
        if (networkRes && networkRes.status === 200 && (networkRes.type === 'basic' || networkRes.type === 'cors')) {
          const resClone = networkRes.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, resClone));
        }
        return networkRes;
      });
    })
  );
});

// Escuchar mensaje para forzar recarga si la pestaña lo solicita
self.addEventListener('message', (event) => {
  if (event.data && (event.data.action === 'skipWaiting' || event.data.type === 'SKIP_WAITING')) {
    self.skipWaiting();
  }
});
