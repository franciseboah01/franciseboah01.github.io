# Portfolio — Francis Eboah · Fondateur d’Excellence Digital Center (EDC)

Site statique PWA publié sur GitHub Pages : **https://franciseboah01.github.io**  
Connecté en direct à la plateforme officielle **Excellence Digital Center (EDC)** : **https://excellencedc.alwaysdata.net**

---

## Positionnement & Architecture

Ce portfolio présente le parcours, l’expertise et les réalisations de **M. EBOAH Amon Francis** (Professeur de Mathématiques / TICE au Lycée Moderne de Sirasso et Fondateur d’EDC) tout en servant de passerelle officielle vers la plateforme **EDC** (`EDC-App.apk`, formations certifiantes QR Code, services numériques et communauté WhatsApp).

```
franciseboah01.github.io/
├── index.html          → Accueil (Francis Eboah, vitrine EDC, aperçu live formations & services, témoignages)
├── about.html          → Parcours, +150 personnes formées, photos remises de certificats, piliers EDC
├── projects.html       → Étude de cas complète de l’écosystème EDC en production & autres réalisations
├── skills.html         → Compétences (Maths/TICE, Bureautique/Excel, Laravel, Flutter, Electron, Data, IA)
├── formations.html     → Catalogue dynamique connecté à /api/v1/formations + guide installation EDC-App.apk
├── services.html       → Catalogue dynamique connecté à /api/v1/services + preuve vivante EDC
├── contact.html        → WhatsApp, App EDC, Communauté, e-mail et formulaire devis WhatsApp
├── 404.html            → Page d’erreur GitHub Pages
├── css/style.css       → Charte officielle EDC (#0052cc, #003380, #ffd60a, #f4f7fb, #16a34a)
├── js/main.js          → Composants, chargement dynamique API EDC (avec secours hors-ligne), formulaire, PWA
├── components/
│   ├── header.html     → En-tête unique + bouton App EDC
│   ├── footer.html     → Pied de page aligné EDC (liens portfolio + liens plateforme officielle EDC)
│   └── bottom-nav.html → Barre mobile (Accueil · Formations · Services · App EDC)
├── manifest.json       → Identité PWA (theme_color #003380)
├── sw.js               → Service worker hors-ligne (v13, n’intercepte pas les appels API cross-origin)
├── robots.txt          → Indexation moteurs de recherche
├── sitemap.xml         → Plan du site
└── assets/             → Photo de profil, bannières formations, favicon EDC/FE, icônes PWA et og-image
```

---

## Synchronisation dynamique avec l’API EDC

Le fichier `js/main.js` interroge en lecture seule les endpoints publics de la plateforme EDC :

- `GET https://excellencedc.alwaysdata.net/api/v1/formations` → alimente `formations.html` (filtres par module + « Gratuites », tarifs, promos, paiement en tranches, aperçu de programme) et l’aperçu sur `index.html`.
- `GET https://excellencedc.alwaysdata.net/api/v1/services` → alimente `services.html` (filtres par catégorie, tarifs/devis, promos) et l’aperçu sur `index.html`.
- `GET https://excellencedc.alwaysdata.net/api/v1/config` → synchronise le numéro WhatsApp, le lien du groupe communautaire et la dernière version d’`EDC-App.apk`.

### Prérequis CORS côté backend EDC (Alwaysdata)
Pour que les navigateurs autorisent ces appels depuis `https://franciseboah01.github.io`, le backend Laravel doit autoriser cette origine dans `CORS_ALLOWED_ORIGINS` (`backend/.env` sur Alwaysdata puis `php artisan config:clear`) :

```env
CORS_ALLOWED_ORIGINS=https://franciseboah01.github.io
```

*(En cas d’absence de réseau ou de CORS non encore déployé, le portfolio bascule automatiquement et proprement sur son aperçu statique intégré — aucune page vide ni erreur visible.)*

---

## Tester en local

Les composants (`header.html`, `footer.html`, `bottom-nav.html`) sont chargés via `fetch` : il faut ouvrir le site via un serveur HTTP local (pas en `file://`).

```powershell
python -m http.server 8000
```

Puis ouvrir `http://localhost:8000`.

---

## Maintenance rapide

- **Modifier une URL EDC ou un contact par défaut** : section `CONFIG` en haut de `js/main.js` (et les liens dans `components/footer.html` / `contact.html`).
- **Modifier une couleur de la charte** : variables `:root` en haut de `css/style.css`.
- **Publier une mise à jour sur GitHub Pages** : incrémenter `CACHE_VERSION` dans `sw.js` pour rafraîchir le cache des visiteurs ayant installé la PWA.
