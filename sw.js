/* ==========================================================================
   sw.js — Service worker du portfolio de Francis Eboah (Fondateur d'EDC)

   FONCTIONNEMENT
   - Requêtes cross-origin (API EDC excellencedc.alwaysdata.net) -> ignorées
     par le service worker afin que le catalogue reste toujours frais.
   - Page HTML (navigation) -> réseau d'abord, cache si hors-ligne.
   - Fichiers statiques locaux (CSS, JS, images, composants) -> cache d'abord
     avec mise à jour en arrière-plan.

   Après une mise à jour importante, incrémenter CACHE_VERSION.
   ========================================================================== */

const CACHE_VERSION = "v13";
const CACHE_NAME = "edc-portfolio-" + CACHE_VERSION;

const FICHIERS_ESSENTIELS = [
    "./",
    "index.html",
    "about.html",
    "projects.html",
    "skills.html",
    "services.html",
    "formations.html",
    "contact.html",
    "404.html",
    "css/style.css",
    "js/main.js",
    "components/header.html",
    "components/footer.html",
    "components/bottom-nav.html",
    "manifest.json",
    "assets/francis-eboah.png",
    "assets/favicon.svg",
    "assets/icon-192.png",
    "assets/icon-512.png"
];

self.addEventListener("install", function (evenement) {
    evenement.waitUntil(
        caches.open(CACHE_NAME).then(function (cache) {
            return Promise.all(
                FICHIERS_ESSENTIELS.map(function (fichier) {
                    return cache.add(new Request(fichier, { cache: "reload" })).catch(function () {
                        // Un fichier manquant ne bloque pas l'installation.
                    });
                })
            );
        })
    );
    self.skipWaiting();
});

self.addEventListener("activate", function (evenement) {
    evenement.waitUntil(
        caches.keys().then(function (noms) {
            return Promise.all(
                noms
                    .filter(function (nom) { return nom !== CACHE_NAME; })
                    .map(function (nom) { return caches.delete(nom); })
            );
        })
    );
    self.clients.claim();
});

self.addEventListener("fetch", function (evenement) {
    const requete = evenement.request;
    if (requete.method !== "GET") return;

    // Ne jamais intercepter les appels vers l'API EDC ou d'autres domaines
    const url = new URL(requete.url);
    if (url.origin !== self.location.origin) return;

    const estNavigation = requete.mode === "navigate";

    if (estNavigation) {
        evenement.respondWith(
            fetch(requete)
                .then(function (reponse) {
                    const copie = reponse.clone();
                    caches.open(CACHE_NAME).then(function (cache) { cache.put(requete, copie); });
                    return reponse;
                })
                .catch(function () {
                    return caches.match(requete).then(function (reponse) {
                        return reponse || caches.match("index.html");
                    });
                })
        );
        return;
    }

    evenement.respondWith(
        caches.match(requete).then(function (reponseCache) {
            const miseAJour = fetch(requete)
                .then(function (reponse) {
                    const copie = reponse.clone();
                    caches.open(CACHE_NAME).then(function (cache) { cache.put(requete, copie); });
                    return reponse;
                })
                .catch(function () { return reponseCache; });

            return reponseCache || miseAJour;
        })
    );
});
