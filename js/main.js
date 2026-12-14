/* ==========================================================================
   main.js — JavaScript UNIQUE du portfolio de Francis Eboah (Fondateur d'EDC)

   CONTENU
     1. Configuration centrale (URLs EDC, API, WhatsApp, PWA)
     2. Utilitaires sûrs (formatage FCFA, URLs, création DOM anti-XSS, cache API)
     3. Chargement des composants partagés (header, footer, bottom-nav)
     4. Navigation active, menu mobile, en-tête fixe & année
     5. Synchronisation dynamique de la config EDC (/api/v1/config)
     6. Catalogue dynamique Formations (/api/v1/formations) + secours statique
     7. Catalogue dynamique Services (/api/v1/services) + secours statique
     8. Aperçu dynamique sur l'accueil (index.html)
     9. Formulaire de demande de service -> WhatsApp (contact.html)
     10. PWA, favicon & bouton WhatsApp flottant
     11. Démarrage

   Chargé dans chaque page avec : <script src="js/main.js" defer></script>
   ========================================================================== */

"use strict";


/* ---------- 1. CONFIGURATION ---------- */
const CONFIG = {
    edcUrl: "https://excellencedc.alwaysdata.net",
    edcApiBase: "https://excellencedc.alwaysdata.net/api/v1",
    edcDownloadUrl: "https://excellencedc.alwaysdata.net/telecharger",
    edcFormationsUrl: "https://excellencedc.alwaysdata.net/formations",
    edcServicesUrl: "https://excellencedc.alwaysdata.net/services",
    edcVerifyUrl: "https://excellencedc.alwaysdata.net/verifier-certificat",
    whatsappNumber: "2250748746140",
    lienCommunaute: "https://chat.whatsapp.com/JefwyV0An08DUR2MvyoDQ3",
    componentsPath: "components/",
    faviconPath: "assets/favicon.svg",
    apiTimeoutMs: 8000,
    apiCacheTtlMs: 5 * 60 * 1000
};

const CONFIG_PWA = {
    manifestPath: "manifest.json",
    serviceWorkerPath: "sw.js",
    themeColor: "#003380",
    appleTouchIcon: "assets/apple-touch-icon.png",
    nomAffiche: "Francis · EDC"
};

const NOMS_PAGES = {
    index: "Accueil",
    about: "À propos",
    projects: "Projets & Écosystème EDC",
    skills: "Compétences",
    formations: "Formations EDC",
    services: "Services numériques",
    contact: "Contact"
};


/* ---------- 2. UTILITAIRES SÛRS & APPELS API ---------- */
function creerElement(tag, options) {
    const el = document.createElement(tag);
    if (!options) return el;

    if (options.className) el.className = options.className;
    if (options.text !== undefined) el.textContent = String(options.text);
    if (options.attrs) {
        Object.keys(options.attrs).forEach(function (cle) {
            const val = options.attrs[cle];
            if (val !== null && val !== undefined) {
                el.setAttribute(cle, String(val));
            }
        });
    }
    if (options.children) {
        options.children.forEach(function (enfant) {
            if (enfant) el.appendChild(enfant);
        });
    }
    return el;
}

function formaterFcfa(montant) {
    const n = Number(montant);
    if (!Number.isFinite(n)) return "";
    return Math.round(n).toLocaleString("fr-FR") + " FCFA";
}

function tronquerTexte(texte, limite) {
    const propre = String(texte || "").trim();
    if (propre.length <= limite) return propre;
    return propre.slice(0, limite).replace(/\s+\S*$/, "") + "…";
}

function resoudreUrlEdc(chemin) {
    if (!chemin || typeof chemin !== "string") return null;
    const propre = chemin.trim();
    if (!propre) return null;
    if (/^https?:\/\//i.test(propre)) return propre;
    if (propre.startsWith("/")) return CONFIG.edcUrl + propre;
    return CONFIG.edcUrl + "/" + propre;
}

function lienWhatsapp(message) {
    const chiffres = String(CONFIG.whatsappNumber || "").replace(/\D+/g, "");
    const base = "https://wa.me/" + (chiffres || "2250748746140");
    return message ? base + "?text=" + encodeURIComponent(message) : base;
}

function lireCacheSession(cle) {
    try {
        const brut = sessionStorage.getItem(cle);
        if (!brut) return null;
        const objet = JSON.parse(brut);
        if (!objet || typeof objet.ts !== "number") return null;
        if (Date.now() - objet.ts > CONFIG.apiCacheTtlMs) {
            sessionStorage.removeItem(cle);
            return null;
        }
        return objet.data;
    } catch (_e) {
        return null;
    }
}

function ecrireCacheSession(cle, data) {
    try {
        sessionStorage.setItem(cle, JSON.stringify({ ts: Date.now(), data: data }));
    } catch (_e) {
        // Navigation privée ou quota atteint : on ignore sans bloquer.
    }
}

async function chargerApiEdc(endpoint) {
    const cleCache = "edc_api_v1_" + endpoint;
    const enCache = lireCacheSession(cleCache);
    if (enCache !== null) {
        return enCache;
    }

    const controleur = typeof AbortController !== "undefined" ? new AbortController() : null;
    const minuterie = controleur
        ? window.setTimeout(function () { controleur.abort(); }, CONFIG.apiTimeoutMs)
        : null;

    try {
        const reponse = await fetch(CONFIG.edcApiBase + endpoint, {
            method: "GET",
            headers: { Accept: "application/json" },
            signal: controleur ? controleur.signal : undefined
        });

        if (!reponse.ok) {
            throw new Error("HTTP " + reponse.status);
        }

        const json = await reponse.json();
        const data = json && Object.prototype.hasOwnProperty.call(json, "data") ? json.data : json;
        ecrireCacheSession(cleCache, data);
        return data;
    } finally {
        if (minuterie !== null) window.clearTimeout(minuterie);
    }
}


/* ---------- 3. CHARGEMENT DES COMPOSANTS ---------- */
async function chargerComposant(idConteneur, fichier, contenuSecours) {
    const conteneur = document.getElementById(idConteneur);
    if (!conteneur) return;

    try {
        const reponse = await fetch(CONFIG.componentsPath + fichier);
        if (!reponse.ok) throw new Error("HTTP " + reponse.status);
        conteneur.innerHTML = await reponse.text();
    } catch (erreur) {
        console.error("Impossible de charger " + fichier + " :", erreur);
        conteneur.innerHTML = contenuSecours;
    }
}

async function chargerBarreDuBas() {
    try {
        const reponse = await fetch(CONFIG.componentsPath + "bottom-nav.html");
        if (!reponse.ok) throw new Error("HTTP " + reponse.status);
        const conteneur = document.createElement("div");
        conteneur.innerHTML = await reponse.text();
        if (conteneur.firstElementChild) {
            document.body.appendChild(conteneur.firstElementChild);
        }
    } catch (erreur) {
        console.error("Impossible de charger bottom-nav.html :", erreur);
    }
}


/* ---------- 4. NAVIGATION ACTIVE, MENU MOBILE & EN-TÊTE FIXE ---------- */
function obtenirPageCourante() {
    const segment = (window.location.pathname.split("/").pop() || "index")
        .replace(/\.html$/i, "");
    return segment || "index";
}

function marquerLienActif() {
    const pageCourante = obtenirPageCourante();

    document.querySelectorAll(".nav-links a, .bottom-nav a").forEach(function (lien) {
        const href = lien.getAttribute("href") || "";
        if (!href || /^https?:\/\//i.test(href) || href.startsWith("#")) return;
        const cible = href.split("#")[0].split("?")[0].replace(/\.html$/i, "") || "index";
        if (cible === pageCourante) {
            lien.classList.add("active");
            lien.setAttribute("aria-current", "page");
        }
    });
}

function initialiserMenuMobile() {
    const entete = document.getElementById("site-header");
    const bouton = document.querySelector(".menu-toggle");
    const liens = document.querySelector(".nav-links");
    if (!entete || !bouton || !liens) return;

    function definirEtat(ouvert) {
        liens.classList.toggle("open", ouvert);
        bouton.setAttribute("aria-expanded", String(ouvert));
        bouton.setAttribute("aria-label", ouvert ? "Fermer le menu" : "Ouvrir le menu");
        bouton.textContent = ouvert ? "✕ Fermer" : "☰ Menu";
    }

    bouton.addEventListener("click", function () {
        definirEtat(!liens.classList.contains("open"));
    });

    liens.addEventListener("click", function (evenement) {
        if (evenement.target.closest("a")) definirEtat(false);
    });

    document.addEventListener("click", function (evenement) {
        if (!entete.contains(evenement.target)) definirEtat(false);
    });

    document.addEventListener("keydown", function (evenement) {
        if (evenement.key === "Escape") definirEtat(false);
    });

    window.matchMedia("(min-width: 921px)").addEventListener("change", function () {
        definirEtat(false);
    });
}

function initialiserEnteteFixe() {
    const entete = document.getElementById("site-header");
    if (!entete) return;

    function mettreAJour() {
        entete.classList.toggle("scrolled", window.scrollY > 10);
    }

    window.addEventListener("scroll", mettreAJour, { passive: true });
    mettreAJour();
}

function mettreAJourAnnee() {
    const annee = document.getElementById("annee");
    if (annee) annee.textContent = String(new Date().getFullYear());
}


/* ---------- 5. SYNCHRONISATION DE LA CONFIG EDC (/api/v1/config) ---------- */
async function synchroniserConfigEdc() {
    try {
        const data = await chargerApiEdc("/config");
        if (!data || typeof data !== "object") return;

        if (data.contact) {
            if (data.contact.whatsapp) {
                const digits = String(data.contact.whatsapp).replace(/\D+/g, "");
                if (digits.length >= 8) {
                    CONFIG.whatsappNumber = digits;
                    document.querySelectorAll("[data-edc-wa-link]").forEach(function (a) {
                        const msg = a.getAttribute("data-edc-wa-msg") || "";
                        a.setAttribute("href", lienWhatsapp(msg));
                    });
                }
            }
            if (data.contact.whatsapp_group_url && /^https?:\/\//i.test(data.contact.whatsapp_group_url)) {
                CONFIG.lienCommunaute = data.contact.whatsapp_group_url;
                document.querySelectorAll("[data-edc-community-link]").forEach(function (a) {
                    a.setAttribute("href", CONFIG.lienCommunaute);
                });
            }
        }

        if (data.latest_app_version) {
            document.querySelectorAll("[data-edc-app-version]").forEach(function (el) {
                el.textContent = "v" + String(data.latest_app_version).replace(/^v/i, "");
            });
        }
    } catch (_erreur) {
        // Configuration par défaut déjà valide : aucun impact utilisateur.
    }
}


/* ---------- 6. RENDU DES CARTES CATALOGUE EDC (ANTI-XSS) ---------- */
function construireMediaCarte(imageUrl, labelBadge, titre, lienCible) {
    const lien = creerElement("a", {
        className: "catalog-media",
        attrs: {
            href: lienCible,
            target: "_blank",
            rel: "noopener noreferrer",
            "aria-label": "Voir le détail de " + titre + " sur EDC"
        }
    });

    function afficherPlaceholder() {
        lien.textContent = "";
        const ph = creerElement("div", {
            className: "catalog-media-placeholder",
            children: [
                creerElement("span", { className: "placeholder-badge", text: labelBadge }),
                creerElement("span", { className: "placeholder-title", text: tronquerTexte(titre, 48) })
            ]
        });
        lien.appendChild(ph);
    }

    const urlResolue = resoudreUrlEdc(imageUrl);
    if (urlResolue) {
        const img = creerElement("img", {
            attrs: {
                src: urlResolue,
                alt: titre,
                loading: "lazy"
            }
        });
        img.addEventListener("error", afficherPlaceholder);
        lien.appendChild(img);
    } else {
        afficherPlaceholder();
    }

    return lien;
}

function construireCarteFormation(formation, compact) {
    const titre = String(formation.title || "Formation EDC");
    const slug = String(formation.slug || "");
    const lienFiche = slug
        ? CONFIG.edcFormationsUrl + "/" + encodeURIComponent(slug)
        : CONFIG.edcFormationsUrl;
    const isFree = Boolean(formation.is_free) || Number(formation.price) <= 0;
    const discount = Number(formation.discount_percent || 0);
    const moduleNom = formation.module && formation.module.name ? String(formation.module.name) : "Formation EDC";

    const carte = creerElement("article", { className: "catalog-card" });
    carte.appendChild(construireMediaCarte(formation.image_url, "EDC · " + moduleNom, titre, lienFiche));

    const corps = creerElement("div", { className: "catalog-body" });

    // Badges
    const badges = creerElement("div", { className: "catalog-badges" });
    badges.appendChild(creerElement("span", { className: "tag", text: moduleNom }));
    if (isFree) {
        badges.appendChild(creerElement("span", { className: "tag tag-vert", text: "✨ Gratuit" }));
    }
    if (!isFree && discount > 0) {
        badges.appendChild(creerElement("span", { className: "tag tag-jaune", text: "PROMO -" + discount + "%" }));
    }
    corps.appendChild(badges);

    // Titre
    const h3 = creerElement("h3", {
        children: [
            creerElement("a", {
                text: titre,
                attrs: { href: lienFiche, target: "_blank", rel: "noopener noreferrer" }
            })
        ]
    });
    corps.appendChild(h3);

    // Description
    if (formation.description) {
        corps.appendChild(creerElement("p", {
            className: "catalog-desc",
            text: tronquerTexte(formation.description, compact ? 115 : 155)
        }));
    }

    // Métadonnées pédagogiques (cours, quiz, certificat)
    const meta = creerElement("div", { className: "catalog-meta-pills" });
    const nbCours = Number(formation.courses_count || 0);
    const nbQuiz = Number(formation.quizzes_count || 0);
    if (nbCours > 0) {
        meta.appendChild(creerElement("span", {
            className: "catalog-meta-pill",
            text: "📚 " + nbCours + (nbCours > 1 ? " cours" : " cours")
        }));
    }
    if (nbQuiz > 0) {
        meta.appendChild(creerElement("span", {
            className: "catalog-meta-pill",
            text: "✅ " + nbQuiz + " quiz"
        }));
    }
    if (formation.offers_certificate) {
        meta.appendChild(creerElement("span", {
            className: "catalog-meta-pill",
            text: "🎓 Certificat QR Code"
        }));
    }
    if (meta.childNodes.length > 0) {
        corps.appendChild(meta);
    }

    // Aperçu programme (mode complet sur formations.html)
    if (!compact) {
        const chapitres = Array.isArray(formation.curriculum_preview) ? formation.curriculum_preview : [];
        const objectifs = Array.isArray(formation.objectives) ? formation.objectives : [];
        const itemsApercu = chapitres.length > 0
            ? chapitres.slice(0, 6).map(function (c) {
                return c.title + (c.duration ? " (" + c.duration + ")" : "");
            })
            : objectifs.slice(0, 5);

        if (itemsApercu.length > 0) {
            const details = creerElement("details", { className: "catalog-curriculum" });
            details.appendChild(creerElement("summary", {
                text: chapitres.length > 0 ? "Aperçu du programme (" + chapitres.length + ")" : "Objectifs clés"
            }));
            const ul = creerElement("ul");
            itemsApercu.forEach(function (ligne) {
                ul.appendChild(creerElement("li", { text: ligne }));
            });
            details.appendChild(ul);
            corps.appendChild(details);
        }
    }

    // Bloc prix & tranches
    const blocPrix = creerElement("div", { className: "catalog-price-block" });
    const lignePrix = creerElement("div", {
        className: "catalog-price" + (isFree ? " is-free" : "")
    });
    lignePrix.appendChild(creerElement("span", {
        text: isFree ? "Gratuit" : formaterFcfa(formation.price)
    }));
    if (!isFree && discount > 0 && Number(formation.original_price) > Number(formation.price)) {
        lignePrix.appendChild(creerElement("span", {
            className: "catalog-price-old",
            text: formaterFcfa(formation.original_price)
        }));
    }
    if (formation.duration) {
        lignePrix.appendChild(creerElement("span", {
            className: "catalog-duration",
            text: "· " + formation.duration
        }));
    }
    blocPrix.appendChild(lignePrix);

    if (!isFree && Number(formation.min_payment_amount) > 0) {
        blocPrix.appendChild(creerElement("div", {
            className: "installment-box",
            text: "💳 Paiement en tranches dès " + formaterFcfa(formation.min_payment_amount)
        }));
    }
    corps.appendChild(blocPrix);

    // Actions officielles EDC
    const actions = creerElement("div", { className: "catalog-actions" });
    actions.appendChild(creerElement("a", {
        className: isFree ? "btn btn-jaune" : "btn",
        text: isFree ? "✨ Commencer dans l’app" : "📱 S’inscrire dans l’app",
        attrs: {
            href: CONFIG.edcDownloadUrl,
            target: "_blank",
            rel: "noopener noreferrer"
        }
    }));

    if (!compact) {
        const msgWa = "Bonjour EDC, je viens du portfolio de Francis Eboah et je souhaite des informations sur la formation « " + titre + " ».";
        actions.appendChild(creerElement("a", {
            className: "btn btn-secondary",
            text: "💬 WhatsApp",
            attrs: {
                href: lienWhatsapp(msgWa),
                target: "_blank",
                rel: "noopener noreferrer"
            }
        }));
    }
    corps.appendChild(actions);

    corps.appendChild(creerElement("a", {
        className: "catalog-detail-link",
        text: "Voir la fiche complète sur EDC →",
        attrs: {
            href: lienFiche,
            target: "_blank",
            rel: "noopener noreferrer"
        }
    }));

    carte.appendChild(corps);
    return carte;
}

function construireCarteService(service, compact) {
    const titre = String(service.title || "Service EDC");
    const slug = String(service.slug || "");
    const lienFiche = slug
        ? CONFIG.edcServicesUrl + "/" + encodeURIComponent(slug)
        : CONFIG.edcServicesUrl;
    const catNom = service.category && service.category.name ? String(service.category.name) : "Service EDC";
    const discount = Number(service.discount_percent || 0);
    const aPrix = service.price !== null && service.price !== undefined && Number(service.price) > 0;

    const carte = creerElement("article", { className: "catalog-card" });
    carte.appendChild(construireMediaCarte(service.image_url, "EDC · " + catNom, titre, lienFiche));

    const corps = creerElement("div", { className: "catalog-body" });

    const badges = creerElement("div", { className: "catalog-badges" });
    badges.appendChild(creerElement("span", { className: "tag", text: catNom }));
    if (aPrix && discount > 0) {
        badges.appendChild(creerElement("span", { className: "tag tag-jaune", text: "PROMO -" + discount + "%" }));
    }
    corps.appendChild(badges);

    corps.appendChild(creerElement("h3", {
        children: [
            creerElement("a", {
                text: titre,
                attrs: { href: lienFiche, target: "_blank", rel: "noopener noreferrer" }
            })
        ]
    }));

    if (service.description) {
        corps.appendChild(creerElement("p", {
            className: "catalog-desc",
            text: tronquerTexte(service.description, compact ? 115 : 155)
        }));
    }

    const blocPrix = creerElement("div", { className: "catalog-price-block" });
    const lignePrix = creerElement("div", { className: "catalog-price" });
    lignePrix.appendChild(creerElement("span", {
        text: aPrix ? formaterFcfa(service.price) : "Sur devis"
    }));
    if (aPrix && discount > 0 && Number(service.original_price) > Number(service.price)) {
        lignePrix.appendChild(creerElement("span", {
            className: "catalog-price-old",
            text: formaterFcfa(service.original_price)
        }));
    }
    blocPrix.appendChild(lignePrix);
    corps.appendChild(blocPrix);

    const actions = creerElement("div", { className: "catalog-actions" });
    actions.appendChild(creerElement("a", {
        className: "btn",
        text: "📱 Commander dans l’app",
        attrs: {
            href: CONFIG.edcDownloadUrl,
            target: "_blank",
            rel: "noopener noreferrer"
        }
    }));

    if (!compact) {
        const msgWa = "Bonjour EDC, je viens du portfolio de Francis Eboah et je souhaite un devis pour le service « " + titre + " ».";
        actions.appendChild(creerElement("a", {
            className: "btn btn-secondary",
            text: "💬 Devis WhatsApp",
            attrs: {
                href: lienWhatsapp(msgWa),
                target: "_blank",
                rel: "noopener noreferrer"
            }
        }));
    }
    corps.appendChild(actions);

    corps.appendChild(creerElement("a", {
        className: "catalog-detail-link",
        text: "Voir le détail sur EDC →",
        attrs: {
            href: lienFiche,
            target: "_blank",
            rel: "noopener noreferrer"
        }
    }));

    carte.appendChild(corps);
    return carte;
}

function afficherSquelettes(conteneur, nombre) {
    conteneur.textContent = "";
    for (let i = 0; i < nombre; i++) {
        const sk = creerElement("div", {
            className: "catalog-skeleton",
            attrs: { "aria-hidden": "true" },
            children: [
                creerElement("div", { className: "skeleton-box skeleton-media" }),
                creerElement("div", { className: "skeleton-box skeleton-line short" }),
                creerElement("div", { className: "skeleton-box skeleton-line title" }),
                creerElement("div", { className: "skeleton-box skeleton-line medium" })
            ]
        });
        conteneur.appendChild(sk);
    }
}

function definirStatutCatalogue(el, enDirect, message) {
    if (!el) return;
    el.classList.toggle("is-live", Boolean(enDirect));
    el.textContent = "";
    el.appendChild(creerElement("span", { className: "catalog-status-dot", attrs: { "aria-hidden": "true" } }));
    el.appendChild(creerElement("span", { text: message }));
}


/* ---------- 7. PAGE FORMATIONS — CATALOGUE DYNAMIQUE API EDC ---------- */
async function initialiserCatalogueFormations() {
    const grille = document.getElementById("edc-formations-grid");
    if (!grille) return;

    const filtres = document.getElementById("edc-formations-filters");
    const statut = document.getElementById("edc-formations-status");
    const secours = document.getElementById("edc-formations-fallback");

    afficherSquelettes(grille, 3);
    if (secours) secours.hidden = true;

    try {
        const liste = await chargerApiEdc("/formations");
        if (!Array.isArray(liste) || liste.length === 0) {
            throw new Error("Catalogue formations vide");
        }

        const formations = liste;
        let filtreActif = "all";

        // Construction des filtres par module + Gratuites
        const modulesMap = new Map();
        let contientGratuites = false;
        formations.forEach(function (f) {
            if (Boolean(f.is_free) || Number(f.price) <= 0) {
                contientGratuites = true;
            }
            if (f.module && f.module.id && f.module.name) {
                modulesMap.set(String(f.module.id), String(f.module.name));
            }
        });

        function rendreListe() {
            const filtrees = formations.filter(function (f) {
                if (filtreActif === "all") return true;
                if (filtreActif === "free") return Boolean(f.is_free) || Number(f.price) <= 0;
                return f.module && String(f.module.id) === filtreActif;
            });

            grille.textContent = "";
            if (filtrees.length === 0) {
                grille.appendChild(creerElement("div", {
                    className: "catalog-empty",
                    text: "Aucune formation disponible dans ce filtre pour le moment."
                }));
                return;
            }
            filtrees.forEach(function (f) {
                grille.appendChild(construireCarteFormation(f, false));
            });
        }

        if (filtres) {
            filtres.textContent = "";
            filtres.hidden = false;

            function ajouterPuce(cle, libelle, classeExtra) {
                const btn = creerElement("button", {
                    className: "filter-chip" + (classeExtra ? " " + classeExtra : "") + (cle === "all" ? " active" : ""),
                    text: libelle,
                    attrs: { type: "button", "data-filter": cle }
                });
                btn.addEventListener("click", function () {
                    filtreActif = cle;
                    filtres.querySelectorAll(".filter-chip").forEach(function (b) {
                        b.classList.toggle("active", b === btn);
                    });
                    rendreListe();
                });
                filtres.appendChild(btn);
            }

            ajouterPuce("all", "Tous les modules (" + formations.length + ")");
            if (contientGratuites) {
                ajouterPuce("free", "✨ Gratuites", "chip-free");
            }
            modulesMap.forEach(function (nom, id) {
                ajouterPuce(id, nom);
            });
        }

        definirStatutCatalogue(
            statut,
            true,
            "Catalogue synchronisé en direct avec EDC · " + formations.length +
                (formations.length > 1 ? " formations actives" : " formation active")
        );
        rendreListe();
    } catch (_erreur) {
        // Secours gracieux : on masque le squelette et on affiche les parcours phares statiques
        grille.textContent = "";
        grille.hidden = true;
        if (filtres) filtres.hidden = true;
        if (secours) secours.hidden = false;
        definirStatutCatalogue(
            statut,
            false,
            "Aperçu des parcours phares EDC · Voir les tarifs & sessions en direct sur la plateforme EDC"
        );
    }
}


/* ---------- 8. PAGE SERVICES — CATALOGUE DYNAMIQUE API EDC ---------- */
async function initialiserCatalogueServices() {
    const grille = document.getElementById("edc-services-grid");
    if (!grille) return;

    const filtres = document.getElementById("edc-services-filters");
    const statut = document.getElementById("edc-services-status");
    const secours = document.getElementById("edc-services-fallback");

    afficherSquelettes(grille, 3);
    if (secours) secours.hidden = true;

    try {
        const liste = await chargerApiEdc("/services");
        if (!Array.isArray(liste) || liste.length === 0) {
            throw new Error("Catalogue services vide");
        }

        const services = liste;
        let categorieActive = "all";

        const categoriesMap = new Map();
        services.forEach(function (s) {
            if (s.category && s.category.id && s.category.name) {
                categoriesMap.set(String(s.category.id), String(s.category.name));
            }
        });

        function rendreListe() {
            const filtresListe = services.filter(function (s) {
                if (categorieActive === "all") return true;
                return s.category && String(s.category.id) === categorieActive;
            });

            grille.textContent = "";
            if (filtresListe.length === 0) {
                grille.appendChild(creerElement("div", {
                    className: "catalog-empty",
                    text: "Aucun service disponible dans cette catégorie pour le moment."
                }));
                return;
            }
            filtresListe.forEach(function (s) {
                grille.appendChild(construireCarteService(s, false));
            });
        }

        if (filtres) {
            filtres.textContent = "";
            filtres.hidden = false;

            function ajouterPuce(cle, libelle) {
                const btn = creerElement("button", {
                    className: "filter-chip" + (cle === "all" ? " active" : ""),
                    text: libelle,
                    attrs: { type: "button", "data-filter": cle }
                });
                btn.addEventListener("click", function () {
                    categorieActive = cle;
                    filtres.querySelectorAll(".filter-chip").forEach(function (b) {
                        b.classList.toggle("active", b === btn);
                    });
                    rendreListe();
                });
                filtres.appendChild(btn);
            }

            ajouterPuce("all", "Toutes les catégories (" + services.length + ")");
            categoriesMap.forEach(function (nom, id) {
                ajouterPuce(id, nom);
            });
        }

        definirStatutCatalogue(
            statut,
            true,
            "Catalogue synchronisé en direct avec EDC · " + services.length +
                (services.length > 1 ? " services disponibles" : " service disponible")
        );
        rendreListe();
    } catch (_erreur) {
        grille.textContent = "";
        grille.hidden = true;
        if (filtres) filtres.hidden = true;
        if (secours) secours.hidden = false;
        definirStatutCatalogue(
            statut,
            false,
            "Aperçu des pôles de services EDC · Catalogue complet en direct sur la plateforme EDC"
        );
    }
}


/* ---------- 9. PAGE D'ACCUEIL — APERÇU DYNAMIQUE FORMATIONS & SERVICES ---------- */
async function initialiserApercuAccueil() {
    const apercuFormations = document.getElementById("home-formations-preview");
    const apercuServices = document.getElementById("home-services-preview");
    if (!apercuFormations && !apercuServices) return;

    const statutFormations = document.getElementById("home-formations-status");
    const statutServices = document.getElementById("home-services-status");

    const taches = [];

    if (apercuFormations) {
        taches.push(
            chargerApiEdc("/formations")
                .then(function (liste) {
                    if (!Array.isArray(liste) || liste.length === 0) return;
                    apercuFormations.textContent = "";
                    liste.slice(0, 3).forEach(function (f) {
                        apercuFormations.appendChild(construireCarteFormation(f, true));
                    });
                    definirStatutCatalogue(statutFormations, true, "En direct depuis EDC");
                })
                .catch(function () {
                    // On conserve l'aperçu statique déjà rendu dans index.html
                })
        );
    }

    if (apercuServices) {
        taches.push(
            chargerApiEdc("/services")
                .then(function (liste) {
                    if (!Array.isArray(liste) || liste.length === 0) return;
                    apercuServices.textContent = "";
                    liste.slice(0, 3).forEach(function (s) {
                        apercuServices.appendChild(construireCarteService(s, true));
                    });
                    definirStatutCatalogue(statutServices, true, "En direct depuis EDC");
                })
                .catch(function () {
                    // On conserve l'aperçu statique déjà rendu dans index.html
                })
        );
    }

    await Promise.all(taches);
}


/* ---------- 10. FORMULAIRE DE SERVICE -> WHATSAPP (contact.html) ---------- */
function initialiserFormulaireService() {
    const formulaire = document.getElementById("form-service");
    if (!formulaire) return;

    const liste = formulaire.elements["service"];
    const demande = new URLSearchParams(window.location.search).get("service");
    if (demande && Array.from(liste.options).some(function (option) {
        return option.value === demande;
    })) {
        liste.value = demande;
    }

    formulaire.addEventListener("submit", function (evenement) {
        evenement.preventDefault();
        if (!formulaire.reportValidity()) return;

        const donnees = new FormData(formulaire);
        const nom = String(donnees.get("nom") || "").trim();
        const service = liste.options[liste.selectedIndex].text.trim();
        const mode = String(donnees.get("mode") || "");
        const message = String(donnees.get("message") || "").trim();

        const lignes = [
            "Bonjour Francis (EDC),",
            "",
            "Je viens de votre portfolio et je souhaite échanger au sujet d'un besoin :",
            "",
            "• Nom : " + nom,
            "• Besoin : " + service,
            "• Mode souhaité : " + mode,
            "• Détails : " + message
        ];

        window.open(lienWhatsapp(lignes.join("\n")), "_blank", "noopener");
    });
}


/* ---------- 11. PWA, FAVICON & BOUTON WHATSAPP FLOTTANT ---------- */
function ajouterBalisesPwa() {
    const balises = [
        { tag: "link", rel: "manifest", href: CONFIG_PWA.manifestPath },
        { tag: "link", rel: "apple-touch-icon", href: CONFIG_PWA.appleTouchIcon },
        { tag: "meta", name: "theme-color", content: CONFIG_PWA.themeColor },
        { tag: "meta", name: "apple-mobile-web-app-capable", content: "yes" },
        { tag: "meta", name: "apple-mobile-web-app-status-bar-style", content: "black-translucent" },
        { tag: "meta", name: "apple-mobile-web-app-title", content: CONFIG_PWA.nomAffiche }
    ];

    balises.forEach(function (info) {
        const element = document.createElement(info.tag);
        if (info.rel) element.rel = info.rel;
        if (info.href) element.href = info.href;
        if (info.name) element.name = info.name;
        if (info.content) element.content = info.content;
        document.head.appendChild(element);
    });
}

function enregistrerServiceWorker() {
    if (!("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register(CONFIG_PWA.serviceWorkerPath).catch(function (erreur) {
        console.error("Service worker non enregistré :", erreur);
    });
}

function ajouterFavicon() {
    if (document.querySelector('link[rel~="icon"]')) return;
    const lien = document.createElement("link");
    lien.rel = "icon";
    lien.type = "image/svg+xml";
    lien.href = CONFIG.faviconPath;
    document.head.appendChild(lien);
}

function ajouterBoutonWhatsappFlottant() {
    const pageCourante = obtenirPageCourante();
    const nomPage = NOMS_PAGES[pageCourante];
    const texte = nomPage
        ? "Bonjour Francis (EDC) 👋, je viens de visiter la page *" + nomPage +
          "* de votre portfolio et j'aimerais être guidé(e)."
        : "Bonjour Francis (EDC) 👋, je viens de votre portfolio et j'aimerais échanger.";

    const lien = creerElement("a", {
        className: "whatsapp-flottant",
        attrs: {
            href: lienWhatsapp(texte),
            target: "_blank",
            rel: "noopener noreferrer",
            "aria-label": "Discuter avec Francis Eboah (EDC) sur WhatsApp",
            "data-edc-wa-link": "",
            "data-edc-wa-msg": texte
        }
    });
    lien.innerHTML =
        '<svg viewBox="0 0 32 32" aria-hidden="true">' +
        '<path d="M16.02 3C9.4 3 4 8.4 4 15.02c0 2.42.7 4.68 1.9 6.58L4 29l7.6-1.85a12 12 0 0 0 4.42.85h.01c6.62 0 12.02-5.4 12.02-12.02C28.04 8.4 22.65 3 16.02 3Zm0 21.9c-1.47 0-2.9-.38-4.15-1.1l-.3-.17-3.12.76.78-3.14-.2-.32a9.86 9.86 0 0 1-1.5-5.21c0-5.46 4.44-9.9 9.9-9.9 5.45 0 9.9 4.44 9.9 9.9s-4.45 9.9-9.9 9.9Zm5.44-7.42c-.3-.15-1.77-.87-2.04-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.17-.17.2-.35.22-.65.07-.3-.15-1.26-.46-2.4-1.47-.89-.79-1.48-1.76-1.66-2.06-.17-.3-.02-.46.13-.61.14-.14.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.07-.15-.67-1.6-.92-2.2-.24-.57-.49-.5-.67-.5h-.57c-.2 0-.52.07-.8.37-.27.3-1.04 1.02-1.04 2.48 0 1.46 1.07 2.87 1.22 3.07.15.2 2.1 3.2 5.08 4.49.71.3 1.26.49 1.69.63.71.22 1.36.19 1.87.12.57-.09 1.77-.72 2.02-1.42.25-.7.25-1.3.17-1.42-.07-.12-.27-.2-.57-.35Z"/>' +
        "</svg><span>WhatsApp EDC</span>";
    document.body.appendChild(lien);
}


/* ---------- 12. DÉMARRAGE ---------- */
async function demarrer() {
    ajouterFavicon();
    ajouterBalisesPwa();
    ajouterBoutonWhatsappFlottant();

    await Promise.all([
        chargerComposant(
            "site-header",
            "header.html",
            '<nav class="navbar"><a href="index.html" class="logo"><span class="logo-text"><span class="logo-name">Francis Eboah</span><span class="logo-sub">Fondateur d’EDC</span></span></a></nav>'
        ),
        chargerComposant(
            "site-footer",
            "footer.html",
            '<div class="footer-bottom"><span>© Francis Eboah · Excellence Digital Center (EDC).</span><strong>Former • Créer • Réussir</strong></div>'
        ),
        chargerBarreDuBas()
    ]);

    marquerLienActif();
    initialiserMenuMobile();
    initialiserEnteteFixe();
    mettreAJourAnnee();
    initialiserFormulaireService();
    enregistrerServiceWorker();

    // Appels API EDC en parallèle (non bloquants pour le rendu initial)
    synchroniserConfigEdc();
    initialiserCatalogueFormations();
    initialiserCatalogueServices();
    initialiserApercuAccueil();
}

demarrer();
