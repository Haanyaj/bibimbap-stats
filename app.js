// La page des stats. Les chiffres viennent de la branche « donnees » (scripts/relever.mjs).
// ?exemple dans l'adresse : faux chiffres, pour voir la page remplie avant l'arrivée des joueurs.
const UNIVERS = "10794111897";
const DEPOT = "Haanyaj/bibimbap-stats";
const EXEMPLE = new URLSearchParams(location.search).has("exemple");
const LOCAL = ["localhost", "127.0.0.1"].includes(location.hostname);
const JOUR = 86400e3;
const $ = (id) => document.getElementById(id);

let courrier = null, stats = null, direct = null, histoire = [], enDirect = false;
let periode = Number(localStorage.getItem("periode")) || 28;

// ---------- Écrire les nombres ----------
const nb = (v, d = 0) => v == null || !isFinite(v) ? "–" : v.toLocaleString("fr-FR", { maximumFractionDigits: d });
const court = (v) => v == null ? "–" : Math.abs(v) >= 1e4 ? v.toLocaleString("fr-FR", { notation: "compact", maximumFractionDigits: 1 }) : nb(v, Math.abs(v) < 10 ? 1 : 0);
const pct = (v) => v == null || !isFinite(v) ? "–" : nb(v * 100, v < 0.1 ? 1 : 0) + " %";
const dollars = (v) => v == null || !isFinite(v) ? "–" : v.toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " $";
const duree = (s) => {
	if (s == null || !isFinite(s)) return "–";
	s = Math.round(s);
	if (s < 60) return s + " s";
	if (s < 3600) return Math.floor(s / 60) + " min" + (s % 60 && s < 600 ? " " + String(s % 60).padStart(2, "0") : "");
	return nb(Math.floor(s / 3600)) + " h " + String(Math.floor((s % 3600) / 60)).padStart(2, "0");
};
const minutes = (v) => duree(v == null ? null : v * 60);
const jour = (t, long) => new Date(t).toLocaleDateString("fr-FR", { timeZone: "UTC", day: "numeric", month: "short", ...(long ? { weekday: "short" } : {}) });
const ilya = (t) => {
	const m = Math.max(0, Math.round((Date.now() - t) / 60e3));
	return m < 1 ? "à l’instant" : m < 60 ? `il y a ${m} min` : m < 2880 ? `il y a ${Math.round(m / 60)} h` : `il y a ${Math.round(m / 1440)} jours`;
};
const pluriel = (n, mot) => `${nb(n)} ${mot}${n >= 2 ? "s" : ""}`;

// ---------- Noms lisibles ----------
const NOMS = {
	Phone: "Téléphone", Tablet: "Tablette", Computer: "Ordinateur", Console: "Console", VR: "Casque VR", New: "Nouveaux", Returning: "Déjà venus", Male: "Garçons", Female: "Filles", Unknown: "Inconnu", RAQI_RESERVED_DIMENSION_VALUES_UNKNOWN: "Inconnu", Others: "Autres", Other: "Autres", Source: "Gagnées", Sink: "Dépensées",
	"Play touche": "« Play » touché", "Table offerte posee": "Table offerte posée", "Gril offert pose": "Gril offert posé", "Deuxieme client paye": "Deuxième client payé", "Cuisinier offert recrute": "Cuisinier offert recruté", "Premieres courses rangees": "Premières courses rangées", "Premier achat paye": "Premier achat payé",
	absence: "pendant l’absence", amende: "amendes", presence: "cadeau de présence", prime_niveau: "primes de niveau", clients: "clients servis", critique: "critique", mission_salle: "missions de la salle", mission_cuisine: "missions de la cuisine", courses: "courses au supermarché", courses_tablette: "courses à la tablette", courses_coursier: "courses du coursier", objectif_servir: "objectif : servir", objectif_embaucher: "objectif : embaucher", objectif_equiper: "objectif : équiper",
	Passee: "Passée", "Vue en entier": "Vue en entier", Reussi: "Réussi", "Pas fini": "Pas fini à temps", Tablette: "Tablette", "Pas assez de pieces a la tablette": "Pas assez de pièces à la tablette",
	Arrivee: "Arrivée", "Jeu lance": "Jeu lancé", "Premier plat commence": "Premier plat commencé", "Premier plat pret": "Premier plat prêt", "Premiere commande prise": "Première commande prise", "Premier client paye": "Premier client payé", "Premiere table nettoyee": "Première table nettoyée", "Premieres courses payees": "Premières courses payées",
	"Plat commence": "Plat commencé", "Plat prepare": "Plat préparé", "Table nettoyee": "Table nettoyée", "Courses payees": "Courses payées", "Courses rangees": "Courses rangées", "Nom propose": "Nom proposé", "Niveau gagne": "Niveau gagné", "Fenetre Robux": "Fenêtre Robux", Depart: "Départ",
	"Fenetre ouverte": "Fenêtre d’achat ouverte", "Article touche": "Article touché", Paye: "Payé", "Reserve vide": "Réserve vide", "Reserve pleine": "Réserve pleine", "Pas assez de pieces au marche": "Pas assez de pièces au marché", "Plus de pieces ni de stock": "Plus de pièces ni de stock",
	"Plat pret mais pas servi": "Plat prêt, pas servi", "Plat en preparation": "Plat en préparation", Etage: "Étage", Supermarche: "Supermarché", "Ecran d accueil": "Écran d’accueil", Echappe: "Échappé", "Rattrape par le joueur": "Rattrapé par le joueur", "Rattrape par le vigile": "Rattrapé par le vigile",
	Decor: "Décor", Equipe: "Équipe", Reserve: "Réserve", "tout passe": "Tout le tutoriel passé", the: "thé", etaler: "étaler", melange: "mélange", bubbletea: "bubble tea", bibimbap_vide: "bibimbap", boeuf: "bœuf", legumes: "légumes",
};
// Achats et gains en pièces : « equipe_serveur2 » devient « Équipe : serveur 2 ».
const FAMILLES = { atelier: "Matériel", equipe: "Équipe", decor: "Décor", mobilier: "Mobilier, gamme", recette: "Recette", couleur: "Couleur", objectif: "Objectif", mission: "Mission", job: "Job", coup: "Coup de pouce", placement: "Réputation" };
const nom = (x) => {
	x = String(x ?? "").replace(/^(Recette|Geste rate|Etape|Salle|Raison|Page|Lecon|Lieu|Derniere action|Fin|Niveau|Article|Joueur|Moyen|Etat|Version) - /, (t) => t.startsWith("Niveau") ? "Niveau " : "");
	const famille = !NOMS[x] && x.match(/^([a-z]+)_(.+)$/);
	if (famille && FAMILLES[famille[1]]) return FAMILLES[famille[1]] + (famille[1] === "mobilier" ? " " : " : ") + (NOMS[famille[2]] ?? famille[2].replaceAll("_", " ").replace(/([a-z])(\d+)$/, "$1 $2"));
	const y = NOMS[x] ?? x.replace(/^Age(\d+)OrOver$/, "$1 ans et plus").replace(/^Age(\d+)(?:To|_)(\d+)$/, "$1 à $2 ans").replace(/^AgeUnder(\d+)$/, "Moins de $1 ans").replaceAll("_", " ").replace(/^Niveau (\d+) a (\d+)$/, "Niveaux $1 à $2");
	return y ? y[0].toUpperCase() + y.slice(1) : "Inconnu";
};
const regions = new Intl.DisplayNames(["fr"], { type: "region" }), langues = new Intl.DisplayNames(["fr"], { type: "language" });
const essayer = (f) => (x) => { try { return f(x) || nom(x); } catch { return nom(x); } };
const pays = essayer((x) => regions.of(x)), langue = essayer((x) => langues.of(x.replace("_", "-")));

// ---------- Lire les stats ----------
const series = (cle) => stats?.mesures?.[cle] ?? [];
const depuis = () => Date.now() - (periode + 1) * JOUR;
// Points par jour, sur la période choisie.
const points = (cle, valeur) => ((valeur ? series(cle).find((s) => s.c[0] === valeur) : series(cle)[0])?.p ?? []).filter((p) => p[0] >= depuis());
const fin = (cle) => points(cle).at(-1);
const somme = (pts) => pts.length ? pts.reduce((a, p) => a + p[1], 0) : null;
// Totaux par valeur : [nom, nombre], du plus grand au plus petit.
const parts = (cle, traduire = nom, i = 0) => series(cle).map((s) => [traduire(s.c[i]), somme(s.p) ?? 0, s]).filter((x) => x[1]).sort((a, b) => b[1] - a[1]);
const entonnoir = (motif) => {
	const cle = Object.keys(stats?.mesures ?? {}).find((k) => k.startsWith("entonnoir:") && motif.test(k.slice(10)));
	return series(cle).map((s) => ({ n: s.n, nom: nom(s.c[0]), v: somme(s.p) ?? 0 })).sort((a, b) => a.n - b.n);
};
// Le début guidé : l'entonnoir détaillé du jeu s'il a déjà des joueurs, sinon celui des premiers pas.
const debut = () => { const e = entonnoir(/^Debut_de_partie$/); return e.length ? e : entonnoir(/onboard/i); };
// Temps moyen depuis « Play » pour chaque étape : [nom, secondes, joueurs], dans l'ordre du jeu.
function rythme() {
	const combien = new Map(series("tempsNombre").map((s) => [s.c[0], somme(s.p) ?? 0]));
	return series("tempsEtape").map((s) => [nom(s.c[0]), s.p[0]?.[1], combien.get(s.c[0]) ?? 0]).filter((x) => x[1] != null).sort((a, b) => a[1] - b[1]);
}
// Le même temps, version du jeu par version : les trois dernières.
function versions() {
	const t = new Map(), vus = new Set();
	for (const s of series("tempsVersion")) {
		const etape = s.c.find((x) => x.startsWith("Etape - ")), v = Number(s.c.find((x) => x.startsWith("Version - "))?.slice(10)); // ordre variable chez Roblox
		if (!etape || !v || s.p[0]?.[1] == null) continue;
		vus.add(v);
		t.set(etape, { ...t.get(etape), [v]: s.p[0][1] });
	}
	const v = [...vus].sort((a, b) => b - a).slice(0, 3);
	return [v, [...t].map(([e, x]) => [nom(e), x]).sort((a, b) => (a[1][v[0]] ?? Infinity) - (b[1][v[0]] ?? Infinity))];
}
// Retour des joueurs : moyenne pesée par les nouveaux du jour. Un jour sans nouveau ne compte pas.
function retour(cle) {
	const neufs = new Map(points("joueursGenre", "New"));
	let n = 0, total = 0;
	for (const [t, v] of points(cle)) { const k = neufs.get(t) ?? 0; n += k; total += v * k; }
	return { taux: n ? total / n : null, n };
}

// ---------- Morceaux de page ----------
function el(balise, classe, ...enfants) {
	const e = document.createElement(balise);
	if (classe) e.className = classe;
	e.append(...enfants.filter((x) => x != null));
	return e;
}
const svg = (balise, a = {}) => {
	const e = document.createElementNS("http://www.w3.org/2000/svg", balise);
	for (const [k, v] of Object.entries(a)) e.setAttribute(k, v);
	return e;
};
const vide = (texte = "Pas encore de chiffres. Ils arrivent un à deux jours après les premières visites.") => el("p", "vide", texte);
function panneau(titre, aide, contenu, largeur = 6) {
	const p = el("section", "verre panneau", el("h2", "", titre), aide ? el("p", "aide", aide) : el("div", "aide"), contenu);
	p.style.setProperty("--l", largeur);
	return p;
}
function chiffre(titre, valeur, detail, pts) {
	const c = el("div", "verre panneau chiffre", el("div", "nom", titre), el("div", "val", valeur), el("div", "det", detail || ""));
	if (pts?.length > 1) c.append(mini(pts));
	return c;
}
function chiffres(...liste) {
	const c = el("div", "chiffres", ...liste);
	c.style.setProperty("--n", liste.length === 5 ? 5 : 4);
	return c;
}
function mini(pts) {
	const max = Math.max(...pts.map((p) => p[1])), min = Math.min(0, ...pts.map((p) => p[1]));
	const xy = pts.map((p, i) => [(i / (pts.length - 1)) * 200, 32 - ((p[1] - min) / (max - min || 1)) * 28]);
	const s = svg("svg", { viewBox: "0 0 200 34", preserveAspectRatio: "none", "aria-hidden": "true" });
	const d = "M" + xy.map((p) => p.map((v) => v.toFixed(1)).join(" ")).join("L");
	s.append(svg("path", { d: d + "L200 34L0 34Z", fill: "#338ced", opacity: ".2" }), svg("path", { d, fill: "none", stroke: "#6aabf1", "stroke-width": 2, "vector-effect": "non-scaling-stroke", "stroke-linejoin": "round" }));
	return el("div", "mini", s);
}
// Liste classée. ecrire(v) : texte de la valeur. part : montre aussi la part du total.
function rang(liste, { ecrire = nb, part = true, couleur, max = 12 } = {}) {
	if (!liste.length) return vide();
	const total = liste.reduce((a, x) => a + x[1], 0), haut = Math.max(...liste.map((x) => x[1])) || 1;
	const bloc = el("ol", "rang", ...liste.slice(0, max).map(([n, v]) => {
		const barre = el("i"); barre.style.width = (v / haut) * 100 + "%";
		if (couleur) barre.style.setProperty("--c", couleur);
		return el("li", "", el("span", "", n), el("span", "v", ecrire(v), part ? el("small", "", pct(v / total)) : null), el("div", "piste", barre));
	}));
	if (liste.length <= max) return bloc;
	return el("div", "", bloc, el("p", "aide", `Et ${liste.length - max} autres, plus petits.`));
}
function pirePerte(e) {
	let pire = null;
	e.forEach((x, i) => { if (i && e[i - 1].v) { const p = 1 - x.v / e[i - 1].v; if (p > 0 && (!pire || p > pire.p)) pire = { i, p, avant: e[i - 1], apres: x }; } });
	return pire;
}
function etapes(e, max = 40) {
	if (!e.length) return vide();
	const depart = e[0].v || 1, pire = pirePerte(e);
	return el("ol", "etapes", ...e.slice(0, max).map((x, i) => {
		const barre = el("i"); barre.style.width = (x.v / depart) * 100 + "%";
		const perte = i && e[i - 1].v ? 1 - x.v / e[i - 1].v : 0;
		return el("li", pire?.i === i ? "pire" : "", el("span", "", x.nom), el("div", "tube", barre), el("span", "n", nb(x.v), el("small", "", pct(x.v / depart))),
			perte > 0 ? el("span", "perte", `${pct(perte)} s’arrêtent avant cette étape${pire?.i === i ? ", la plus grosse perte" : ""}`) : null);
	}));
}
function tableau(tetes, lignes) {
	if (!lignes.length) return vide();
	const t = el("table", "", el("thead", "", el("tr", "", ...tetes.map((x) => { const th = el("th", "", x); th.scope = "col"; return th; }))), el("tbody", "", ...lignes.map((l) => el("tr", "", ...l.map((c) => el("td", "", c))))));
	const boite = el("div", "defile", t);
	boite.tabIndex = 0; boite.setAttribute("role", "region"); boite.setAttribute("aria-label", tetes[0]);
	return boite;
}

// ---------- Graphiques ----------
const COULEURS = ["#338ced", "#e76624", "#00a888", "#d28e05"];
const taille = new ResizeObserver((l) => l.forEach((x) => x.target._tracer?.()));
// liste : [{ nom, p: [[jour, valeur, 1 si peu fiable]] }]. barres : empilées ; sinon des lignes.
function graphe(liste, { ecrire = nb, axe = court, barres = false, fractions = false } = {}) {
	liste = liste.filter((s) => s.p.length);
	if (!liste.length) return vide();
	const temps = [...new Set(liste.flatMap((s) => s.p.map((p) => p[0])))].sort((a, b) => a - b);
	const cartes = liste.map((s) => new Map(s.p.map((p) => [p[0], p])));
	const H = 230, G = 46, D = 10, HAUT = 12, BAS = 26;
	const boite = el("div", "graphe");
	const lignes = (t) => liste.map((s, i) => [s.nom, cartes[i].get(t), COULEURS[i]]);
	let choisi = temps.length - 1;

	boite._tracer = () => {
		const L = boite.clientWidth;
		if (!L) return;
		const hauteur = (t) => barres ? cartes.reduce((a, m) => a + (m.get(t)?.[1] ?? 0), 0) : Math.max(...cartes.map((m) => m.get(t)?.[1] ?? 0));
		const max = echelle(Math.max(...temps.map(hauteur)), fractions);
		const pas = (L - G - D) / temps.length;
		const X = (i) => G + pas * (i + 0.5), Y = (v) => H - BAS - (v / max) * (H - HAUT - BAS);
		const s = svg("svg", { viewBox: `0 0 ${L} ${H}`, height: H, role: "img", tabindex: 0, "aria-label": liste.map((x) => `${x.nom} : dernier chiffre ${ecrire(x.p.at(-1)[1])}`).join(". ") + ". Flèches gauche et droite pour lire chaque jour." });
		for (let k = 0; k <= 4; k++) {
			const y = Y((max * k) / 4), t = svg("text", { x: G - 9, y: y + 4, "text-anchor": "end" });
			t.textContent = axe((max * k) / 4);
			s.append(svg("line", { x1: G, x2: L - D, y1: y, y2: y, stroke: "#fff", "stroke-opacity": k ? 0.1 : 0.3 }), t);
		}
		const saut = Math.ceil(temps.length / Math.max(2, Math.floor((L - G) / 74)));
		temps.forEach((t, i) => {
			if ((temps.length - 1 - i) % saut) return;
			const x = svg("text", { x: X(i), y: H - 6, "text-anchor": "middle" }); x.textContent = jour(t); s.append(x);
		});
		const repere = svg("rect", { y: HAUT, height: H - HAUT - BAS, width: barres ? pas : 1, fill: "#fff", opacity: 0, rx: barres ? 6 : 0 });
		s.append(repere);
		if (barres) {
			const w = Math.min(34, pas * 0.68);
			temps.forEach((t, i) => {
				let base = 0;
				const plein = cartes.map((m, k) => [m.get(t)?.[1] ?? 0, COULEURS[k]]).filter((x) => x[0]);
				plein.forEach(([v, c], k) => {
					const bas = Y(base) - (k ? 2 : 0), haut = Math.min(Y(base + v), bas - 1), r = k === plein.length - 1 ? Math.min(4, w / 2, bas - haut) : 0;
					base += v;
					s.append(svg("path", { fill: c, d: `M${X(i) - w / 2} ${bas}V${haut + r}q0 ${-r} ${r} ${-r}h${w - 2 * r}q${r} 0 ${r} ${r}V${bas}Z` }));
				});
			});
		} else liste.forEach((x, k) => {
			let d = "", suite = false;
			temps.forEach((t, i) => { const p = cartes[k].get(t); if (p) d += `${suite ? "L" : "M"}${X(i)} ${Y(p[1])}`; suite = !!p; });
			s.append(svg("path", { d, fill: "none", stroke: COULEURS[k], "stroke-width": 2, "stroke-linejoin": "round", "stroke-linecap": "round" }));
			if (temps.length <= 14) temps.forEach((t, i) => { const p = cartes[k].get(t); if (p) s.append(svg("circle", { cx: X(i), cy: Y(p[1]), r: 4, fill: COULEURS[k], stroke: "#1f1a2c", "stroke-width": 2 })); });
		});
		const montrer = (i) => {
			choisi = Math.max(0, Math.min(temps.length - 1, i));
			repere.setAttribute("x", barres ? X(choisi) - pas / 2 : X(choisi)); repere.setAttribute("opacity", barres ? 0.08 : 0.45);
			const r = s.getBoundingClientRect();
			bulle(r.left + (X(choisi) / L) * r.width, r.top, jour(temps[choisi], true), lignes(temps[choisi]).map(([n, p]) => [n, p ? ecrire(p[1]) + (p[2] ? " (peu fiable)" : "") : "–"]));
		};
		const cacher = () => { repere.setAttribute("opacity", 0); $("bulle").hidden = true; };
		s.addEventListener("pointermove", (e) => { const r = s.getBoundingClientRect(); montrer(Math.floor((((e.clientX - r.left) / r.width) * L - G) / pas)); });
		s.addEventListener("pointerleave", cacher); s.addEventListener("blur", cacher);
		s.addEventListener("focus", () => s.matches(":focus-visible") && montrer(choisi));
		s.addEventListener("keydown", (e) => { const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (d) { e.preventDefault(); montrer(choisi + d); } });
		boite.querySelector("svg")?.remove();
		boite.append(s);
	};
	if (liste.length > 1) boite.append(el("div", "legende", ...liste.map((s, i) => { const c = el("i"); c.style.background = COULEURS[i]; return el("span", "", c, s.nom); })));
	taille.observe(boite);
	return boite;
}
// Haut de l'axe : quatre pas ronds, et des nombres entiers quand on compte des choses.
function echelle(v, fractions) {
	if (!(v > 0)) return fractions ? 0.04 : 4;
	const p = v / 4, d = 10 ** Math.floor(Math.log10(p));
	const pas = [1, 1.25, 1.5, 2, 2.5, 3, 4, 5, 7.5, 10].map((k) => k * d).find((k) => k >= p * 0.9999);
	return 4 * (fractions ? pas : Math.ceil(pas));
}
function bulle(x, y, titre, lignes) {
	const b = $("bulle");
	b.replaceChildren(el("strong", "", titre), ...lignes.map(([n, v]) => el("div", "", el("span", "", n), el("span", "", v))));
	b.hidden = false;
	b.style.transform = `translate(${Math.max(8, Math.min(innerWidth - b.offsetWidth - 8, x - b.offsetWidth / 2))}px, ${Math.max(8, y - b.offsetHeight - 6)}px)`;
}
const une = (titre, cle) => [{ nom: titre, p: points(cle) }];
const TAUX = { ecrire: pct, axe: pct, fractions: true };

// ---------- Ce qu'il faut regarder en premier ----------
function pistes() {
	const l = [];
	const pas = debut(), pire = pirePerte(pas);
	if (pire) l.push([pct(pire.p), `des nouveaux s’arrêtent avant « ${pire.apres.nom} »`, `${nb(pire.avant.v)} ont fini « ${pire.avant.nom} », ${nb(pire.apres.v)} vont plus loin. C’est la marche la plus haute du début.`]);
	const un = (cle, texte, aide) => { const p = parts(cle), t = p.reduce((a, x) => a + x[1], 0); if (p.length) l.push([pct(p[0][1] / t), texte(p[0][0]), aide(p[0][1], t)]); };
	un("partisEtape", (n) => `des clients perdus : « ${n.toLowerCase()} »`, (a, t) => `${nb(a)} clients sur ${nb(t)} partis sans payer.`);
	un("blocages", (n) => `des blocages : « ${n.toLowerCase()} »`, (a, t) => `${nb(a)} fois sur ${nb(t)}. Le joueur voulait agir et n’a pas pu.`);
	un("finAction", (n) => `des visites finissent après « ${n.toLowerCase()} »`, (a, t) => `${nb(a)} visites sur ${nb(t)}.`);
	const notes = series("platsNote").map((s) => [nom(s.c[0]), s.p[0]?.[1], somme(series("platsParRecette").find((x) => x.c[0] === s.c[0])?.p ?? [])]).filter((x) => x[1] != null && x[2] >= 10).sort((a, b) => a[1] - b[1]);
	if (notes.length > 1) l.push([nb(notes[0][1]), `sur 100 : « ${notes[0][0]} » est le plat le moins bien réussi`, `Moyenne sur ${nb(notes[0][2])} plats faits à la main.`]);
	return l;
}

// ---------- Les rubriques ----------
const jours = () => {
	const t = new Map();
	const cles = { joueurs: "joueurs", visites: "visites", duree: "dureeVisite", heures: "heures", j1: "j1", robux: "robux", acheteurs: "acheteurs" };
	const poser = (n, pts) => pts.forEach(([d, v]) => t.set(d, { ...t.get(d), [n]: v }));
	for (const [n, c] of Object.entries(cles)) poser(n, points(c));
	poser("neufs", points("joueursGenre", "New"));
	return [...t].sort((a, b) => b[0] - a[0]).filter(([, x]) => x.joueurs != null);
};
const dernier = (cle, ecrire = nb) => { const p = fin(cle); return [ecrire(p?.[1]), p ? `le ${jour(p[0])}` : "pas encore de chiffre", points(cle)]; };

const VUES = {
	apercu: ["Aperçu", "M4 13h6V4H4zM14 20h6V11h-6zM4 20h6v-3H4zM14 7h6V4h-6z", () => {
		const r = retour("j1"), l = pistes(), votes = (direct?.pour ?? 0) + (direct?.contre ?? 0);
		const heros = el("section", "verre panneau direct",
			el("h2", "", el("span", enDirect ? "temoin" : "temoin coupe"), enDirect ? "En direct" : "Dernier relevé"),
			el("div", "gros", nb(direct?.enLigne)), el("div", "enligne", direct?.enLigne >= 2 ? "joueurs en ligne" : "joueur en ligne"), semaine(),
			el("dl", "", ...[["Visites", nb(direct?.visites)], ["Favoris", nb(direct?.favoris)], ["Avis positifs", votes ? pct(direct.pour / votes) : "–"], ["Mise à jour", direct?.maj ? ilya(Date.parse(direct.maj)) : "–"]].map(([a, b]) => el("div", "", el("dt", "", a), el("dd", "", b)))));
		return [
			heros,
			panneau("À regarder en premier", "Les points où le jeu perd le plus de joueurs ou de clients, depuis le lancement.", l.length ? el("ul", "pistes", ...l.slice(0, 5).map(([v, t, d]) => el("li", "", el("b", "", v), el("span", "", t), el("small", "", d)))) : vide("Pas encore assez de visites pour repérer un problème. Cette liste se remplit seule."), 7),
			chiffres(
				chiffre("Joueurs par jour", ...dernier("joueurs")),
				chiffre("Durée d’une visite", ...dernier("dureeVisite", minutes)),
				chiffre("Reviennent le lendemain", pct(r.taux), r.n ? `sur ${pluriel(r.n, "nouveau").replace("nouveaus", "nouveaux")}` : "pas encore de recul", points("j1")),
				chiffre("Robux gagnés", nb(somme(points("robux"))), periode === 90 ? "depuis le lancement" : `sur ${periode} jours`, points("robux")),
			),
			panneau("Joueurs par jour", "Nouveaux et déjà venus.", graphe([{ nom: "Nouveaux", p: points("joueursGenre", "New") }, { nom: "Déjà venus", p: points("joueursGenre", "Returning") }], { barres: true }), 7),
			panneau("Durée moyenne d’une visite", "Plus elle monte, plus le jeu accroche.", graphe(une("Durée", "dureeVisite"), { ecrire: minutes, axe: (v) => nb(v, 1) + " min", fractions: true }), 5),
			panneau("Les premiers pas", "Combien de nouveaux joueurs arrivent à chaque étape.", etapes(debut()), 12),
		];
	}],
	joueurs: ["Joueurs", "M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM2 20c0-3.5 3-6 7-6s7 2.5 7 6M16 3.5a4 4 0 0 1 0 7M18 14.5c2.4.8 4 2.8 4 5.5", () => {
		const r1 = retour("j1"), r7 = retour("j7"), r30 = retour("j30");
		const sur = (r) => r.n ? `sur ${nb(r.n)} nouveaux` : "pas encore de recul";
		const reste = series("tranchesDuree").map((s) => [Number(s.c[0]), somme(s.p) ?? 0]).filter((x) => isFinite(x[0])).sort((a, b) => a[0] - b[0]).map(([s, v], i) => ({ n: i, nom: s ? `Encore là après ${duree(s)}` : "Arrivée", v }));
		const tranches = reste.filter((x, i) => !i || [30, 60, 180, 300, 600, 1200, 1800, 3600].some((s) => x.nom.endsWith(" " + duree(s))));
		return [
			chiffres(
				chiffre("Joueurs du mois", ...dernier("mois")),
				chiffre("Joueurs différents", nb(somme(series("uniques")[0]?.p ?? [])), "depuis le lancement"),
				chiffre("Reviennent le lendemain", pct(r1.taux), sur(r1)),
				chiffre("Reviennent après 7 jours", pct(r7.taux), sur(r7)),
				chiffre("Reviennent après 30 jours", pct(r30.taux), sur(r30)),
				chiffre("Temps par joueur", ...dernier("tempsParJoueur", minutes)),
				chiffre("Visites", ...dernier("visites")),
				chiffre("Fidélité", ...dernier("fidelite", pct)),
			),
			panneau("Visites par jour", "", graphe(une("Visites", "visites"), { barres: true })),
			panneau("Heures jouées par jour", "", graphe(une("Heures", "heures"), { barres: true, ecrire: (v) => duree(v * 3600), fractions: true })),
			panneau("Retour des joueurs", "Part des nouveaux d’un jour qui reviennent.", graphe([{ nom: "Le lendemain", p: points("j1") }, { nom: "Après 7 jours", p: points("j7") }, { nom: "Après 30 jours", p: points("j30") }], TAUX)),
			panneau("Pic de joueurs en même temps", "28 jours au plus.", graphe(une("Pic", "pic"), { barres: true, ecrire: (v) => nb(v, 1) })),
			panneau("Combien de temps ils restent", "Part des visites encore en cours après chaque durée.", etapes(tranches), 12),
			panneau("Appareils", "Depuis le lancement, comme les listes suivantes.", rang(parts("appareils")), 4),
			panneau("Pays", "Les 15 premiers au plus.", rang(parts("pays", pays)), 4),
			panneau("Langues", "", rang(parts("langues", langue)), 4),
			panneau("Âges", "", rang(parts("ages"))),
			panneau("Garçons et filles", "", rang(parts("genres"))),
			panneau("Jour par jour", "", tableau(["Jour", "Joueurs", "Nouveaux", "Visites", "Durée d’une visite", "Temps joué", "Reviennent le lendemain", "Robux", "Acheteurs"], jours().map(([t, x]) => [jour(t, true), nb(x.joueurs), nb(x.neufs ?? 0), nb(x.visites), minutes(x.duree), duree((x.heures ?? 0) * 3600), x.neufs ? pct(x.j1) : "–", nb(x.robux ?? 0), nb(x.acheteurs ?? 0)])), 12),
		];
	}],
	parcours: ["Parcours", "M6 19a2 2 0 1 0 0-.01M18 5a2 2 0 1 0 0-.01M8 19h7a4 4 0 0 0 0-8H9a3 3 0 0 1 0-6h7", () => {
		const temps = rythme(), lire = new Map(temps.map((x) => [x[0], x])), [v, lignes] = versions();
		const attente = "Ces chiffres arrivent un à deux jours après la mise à jour « Tout arrive plus tôt ».";
		const scene = parts("sceneFin"), passee = scene.find((x) => x[0] === "Passée")?.[1] ?? 0, scenes = scene.reduce((a, x) => a + x[1], 0);
		const avant = (e, x) => { const p = lire.get(e); return chiffre(x, duree(p?.[1]), p ? `en moyenne, sur ${nb(p[2])} joueurs` : "pas encore de chiffre"); };
		const e = entonnoir(/^Debut_de_partie$/), total = e[0]?.v, courses = e.find((x) => x.nom === "Premières courses payées")?.v;
		return [
			chiffres(
				avant("Premier client payé", "Premier client payé après"),
				avant("Cuisinier offert recruté", "Cuisinier offert après"),
				avant("Niveau 3", "Niveau 3 après"),
				chiffre("Vont jusqu’aux courses", pct(total ? courses / total : null), total ? `sur ${nb(total)} nouveaux` : "25 % avant la mise à jour"),
				chiffre("Scène du rêve passée", pct(scenes ? passee / scenes : null), scenes ? `sur ${nb(scenes)} joueurs` : "pas encore de chiffre"),
			),
			panneau("Le début guidé", "Chaque geste de la première visite. C’est ici que la mise à jour doit se voir.", e.length ? etapes(e) : vide(attente), 12),
			panneau("Temps pour arriver à chaque étape", "Depuis « Play », en moyenne, chez ceux qui y arrivent.", temps.length ? tableau(["Étape", "Temps", "Joueurs"], temps.map(([n, s, k]) => [n, duree(s), nb(k)])) : vide(attente)),
			panneau("Version contre version", "Le même temps dans les trois dernières versions du jeu.", lignes.length ? tableau(["Étape", ...v.map((x) => `Version ${x}`)], lignes.map(([n, x]) => [n, ...v.map((k) => duree(x[k]))])) : vide(attente)),
			panneau("Les premiers pas, depuis le lancement", "L’ancien suivi, gardé pour comparer avec les premières semaines.", etapes(entonnoir(/onboard/i)), 12),
			panneau("Le nom du restaurant", "Proposé après la première embauche ou au niveau 3. Il est facultatif : ne pas le choisir n’arrête pas le jeu.", etapes(entonnoir(/^Nom_restaurant$/)), 12),
			panneau("Niveaux atteints", "Combien de joueurs arrivent à chaque niveau.", etapes(entonnoir(/^Niveaux$/)), 12),
			panneau("Dernière action avant de partir", "", rang(parts("finAction"), { couleur: "var(--s2)" }), 4),
			panneau("Lieu au moment de partir", "", rang(parts("finLieu"), { couleur: "var(--s2)" }), 4),
			panneau("Niveau au moment de partir", "", rang(parts("finNiveau"), { couleur: "var(--s2)" }), 4),
		];
	}],
	cuisine: ["En jeu", "M3 11h18a9 9 0 0 1-6 8.5V21H9v-1.5A9 9 0 0 1 3 11zM8 7c0-2 2-2 2-4M13 7c0-2 2-2 2-4", () => {
		const plats = parts("platsParRecette"), notes = new Map(series("platsNote").map((s) => [nom(s.c[0]), s.p[0]?.[1]]));
		const gestes = parts("platsGeste"), aucun = gestes.find((x) => x[0] === "Aucun")?.[1] ?? 0, tous = somme(gestes.map((x) => [0, x[1]]));
		const nbCritiques = somme(series("critiqueNombre")[0]?.p ?? []);
		const partis = somme(parts("partisEtape").map((x) => [0, x[1]]));
		return [
			chiffres(
				chiffre("Plats faits à la main", nb(somme(plats.map((x) => [0, x[1]]))), "depuis le lancement"),
				chiffre("Plats sans geste raté", pct(tous ? aucun / tous : null), "sur les plats faits à la main"),
				chiffre("Clients partis sans payer", nb(partis), "ils ont trop attendu"),
				chiffre("Note du critique", nb(series("critiqueNote")[0]?.p[0]?.[1], 1), nbCritiques ? `étoiles, sur ${pluriel(nbCritiques, "passage")}` : "pas encore passé"),
			),
			panneau("Plats et réussite", "Note moyenne sur 100.", tableau(["Plat", "Préparés", "Note"], plats.map(([n, v]) => [n, nb(v), nb(notes.get(n))]))),
			panneau("Geste le moins réussi", "Pour chaque plat, l’étape qui a coûté le plus de points.", rang(gestes.filter((x) => x[0] !== "Aucun"), { couleur: "var(--s2)" })),
			panneau("Pourquoi les clients partent", "", rang(parts("partisEtape"), { couleur: "var(--s2)" }), 4),
			panneau("Où ils attendaient", "", rang(parts("partisSalle"), { couleur: "var(--s2)" }), 4),
			panneau("Ce qui bloque les joueurs", "", rang(parts("blocages"), { couleur: "var(--s2)" }), 4),
			panneau("Temps passé par lieu", "", rang(parts("lieux"), { ecrire: duree }), 4),
			panneau("Pages ouvertes", "", rang(parts("pages")), 4),
			panneau("Leçons lues", "", rang(parts("lecons")), 4),
			panneau("Comment ils font leurs courses", "Courses payées, à la tablette, au supermarché ou par un coursier.", rang(parts("coursesMoyen")), 4),
			panneau("Pique-nique", "Inscrits, réussis et pas finis à temps.", rang(parts("piquenique"), { part: false }), 4),
			panneau("Clients qui fuient sans payer", "Comment finit la poursuite.", rang(parts("mauvaisPayeurs")), 4),
		];
	}],
	argent: ["Argent", "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7.5l4.5 4.5-4.5 4.5L7.500 12z", () => {
		// Roblox ne rend pas toujours les deux découpages dans le même ordre, et compte les dépenses en négatif.
		const objets = (flux) => series("piecesObjets").filter((s) => s.c.includes(flux)).map((s) => [nom(s.c.find((x) => x !== flux)), Math.abs(somme(s.p) ?? 0)]).sort((a, b) => b[1] - a[1]);
		const sur = periode === 90 ? "depuis le lancement" : `sur ${periode} jours`;
		return [
			chiffres(
				chiffre("Robux gagnés", nb(somme(points("robux"))), sur, points("robux")),
				chiffre("Joueurs qui achètent", ...dernier("tauxAcheteurs", pct)),
				chiffre("Robux par joueur", ...dernier("robuxParJoueur", (v) => nb(v, 2))),
				chiffre("Robux par acheteur", ...dernier("robuxParAcheteur", (v) => nb(v, 1))),
			),
			panneau("Robux par jour", "", graphe(une("Robux", "robux"), { barres: true })),
			panneau("Acheteurs par jour", "", graphe(une("Acheteurs", "acheteurs"), { barres: true })),
			panneau("De la fenêtre d’achat au paiement", "", etapes(entonnoir(/^Achat_Robux$/))),
			panneau("De la boutique au paiement", "", etapes(entonnoir(/^Boutique$/))),
			panneau("Articles vendus", "Robux dépensés par article.", rang(parts("robuxArticles"))),
			panneau("D’où viennent les Robux", "", rang(parts("robuxSource"))),
			panneau("Pièces gagnées et dépensées", "Si l’écart grandit, les joueurs n’ont plus rien à acheter.", graphe([{ nom: "Gagnées", p: points("piecesFlux", "Source") }, { nom: "Dépensées", p: points("piecesFlux", "Sink").map(([t, v, ...x]) => [t, Math.abs(v), ...x]) }]), 12),
			panneau("Comment ils gagnent des pièces", "", rang(objets("Source")), 4),
			panneau("À quoi ils les dépensent", "", rang(objets("Sink"), { couleur: "var(--s2)" }), 4),
			panneau("Pièces en poche", "Moyenne par tranche de niveau.", rang(parts("piecesSolde").sort((a, b) => parseInt(a[0].match(/\d+/)) - parseInt(b[0].match(/\d+/))), { part: false, max: 13 }), 4),
		];
	}],
	decouverte: ["Découverte", "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM15.500 8.500l-2 5-5 2 2-5z", () => {
		const S = (c) => somme(points(c)), vues = S("pubVues"), clics = S("pubClics"), cout = S("pubDepense");
		const lire = (cle, id) => somme(series(cle).find((s) => s.c[0] === id)?.p ?? []);
		const image = (cle) => new Map(series(cle).map((s) => [s.c[0], s.p[0]?.[1]]));
		const t = image("vignettesTaux"), d = image("vignettesDuree");
		return [
			chiffres(
				chiffre("Ont vu le jeu", ...dernier("vus")),
				chiffre("Ont ouvert sa page", ...dernier("pageOuverte")),
				chiffre("Ont joué", ...dernier("ontJoue")),
				chiffre("Cliquent dessus", ...dernier("tauxClic", pct)),
				chiffre("Jouent après la page", ...dernier("tauxJeu", pct)),
				chiffre("Du premier regard au jeu", ...dernier("tauxTotal", pct)),
				chiffre("Lancent depuis l’accueil", ...dernier("recoClic", pct)),
				chiffre("Vraies parties", ...dernier("tauxQualifie", pct)),
			),
			panneau("Joueurs qui voient le jeu", "Sur Roblox, chaque jour.", graphe(une("Ont vu", "vus"), { barres: true })),
			panneau("Du regard au jeu", "", graphe([{ nom: "Cliquent", p: points("tauxClic") }, { nom: "Jouent après la page", p: points("tauxJeu") }, { nom: "Du regard au jeu", p: points("tauxTotal") }], TAUX)),
			panneau("D’où viennent les joueurs", "Depuis le lancement.", rang(parts("origines"))),
			panneau("Images de la page du jeu", "30 derniers jours. La meilleure image donne le plus de vraies parties.", tableau(["Image", "Vues", "Vraies parties", "Durée"], parts("vignettesVues", (x) => x).map(([id, v]) => [id, nb(v), pct(t.get(id)), minutes(d.get(id))]))),
			chiffres(
				chiffre("Pubs vues", nb(vues), `${dollars(vues ? (cout / vues) * 1000 : null)} les 1 000 vues`, points("pubVues")),
				chiffre("Clics sur les pubs", nb(clics), `${pct(vues ? clics / vues : null)} des vues`, points("pubClics")),
				chiffre("Dépense de pub", dollars(cout), "en dollars", points("pubDepense")),
				chiffre("Prix d’un clic", dollars(clics ? cout / clics : null), "en moyenne"),
			),
			panneau("Campagnes de pub", "Depuis le lancement.", tableau(["Campagne", "Vues", "Clics", "Taux de clic", "Dépense", "Prix d’un clic"], parts("pubCampagnesVues", (x) => x).map(([id, v]) => { const c = lire("pubCampagnesClics", id), $$ = lire("pubCampagnesDepense", id); return [id, nb(v), nb(c), pct(c / v), dollars($$), dollars(c ? $$ / c : null)]; })), 12),
			panneau("Ce que Roblox regarde pour recommander le jeu", "Derniers chiffres connus. Un temps de jeu et un retour plus élevés font monter le jeu sur la page d’accueil de Roblox.", reco(), 12),
		];
	}],
	avis: ["Avis", "M4 5h16v11H9l-5 4zM8 9h8M8 12h5", () => {
		const de = (genre) => (courrier?.lettres ?? []).filter((x) => x.genre === genre);
		const avis = de("avis"), notes = avis.filter((x) => x.note), sans = courrier ? "Pas encore de lettre." : "Les lettres n’ont pas encore été relevées.";
		const liste = (l) => l.length ? el("ol", "lettres", ...l.map((x) => {
			const e = x.note ? el("span", "note", "★".repeat(x.note) + "☆".repeat(5 - x.note)) : null;
			e?.setAttribute("role", "img"); e?.setAttribute("aria-label", `${x.note} sur 5`);
			return el("li", "", el("small", "", e, `${jour(x.heure)}${x.version ? `, version ${x.version}` : ""}`), el("p", x.texte ? "" : "muet", x.texte || "Sans texte"));
		})) : vide(sans);
		return [
			chiffres(
				chiffre("Note moyenne", nb(notes.length ? notes.reduce((a, x) => a + x.note, 0) / notes.length : null, 1), notes.length ? `sur 5, ${pluriel(notes.length, "note")}` : "pas encore de note"),
				chiffre("Lettres reçues", nb(courrier?.total), courrier?.total > courrier?.lettres.length ? `les ${courrier.lettres.length} dernières sont lues ici` : "depuis le lancement"),
				chiffre("Problèmes", nb(courrier ? de("bug").length : null), "signalés au facteur"),
				chiffre("Idées", nb(courrier ? de("idee").length : null), "données au facteur"),
			),
			panneau("Étoiles", "Toutes les notes, sans tenir compte de la période choisie.", notes.length ? rang([5, 4, 3, 2, 1].map((n) => [pluriel(n, "étoile"), notes.filter((x) => x.note === n).length]), { couleur: "var(--s4)" }) : vide(sans), 4),
			panneau("Avis", "Les plus récents d’abord.", liste(avis), 8),
			panneau("Problèmes signalés", "", liste(de("bug"))),
			panneau("Idées des joueurs", "", liste(de("idee"))),
		];
	}],
	technique: ["Technique", "M3 12h4l3-8 4 16 3-8h4", () => {
		const appareils = series("ipsAppareil").map((s) => ({ nom: nom(s.c[0]), p: s.p.filter((p) => p[0] >= depuis()) })).slice(0, 4);
		const rates = parts("sauvegardes", (x) => x), ok = rates.filter((x) => /ok|success|200/i.test(x[0])).reduce((a, x) => a + x[1], 0), tout = rates.reduce((a, x) => a + x[1], 0);
		const erreurs = Object.entries(stats?.erreurs ?? {});
		return [
			chiffres(
				chiffre("Images par seconde", ...dernier("ips")),
				chiffre("Plantages chez les joueurs", nb(somme(points("plantages"))), "28 jours au plus", points("plantages")),
				chiffre("Plantages des serveurs", nb(somme(points("plantagesServeur"))), "28 jours au plus"),
				chiffre("Sauvegardes réussies", pct(tout ? ok / tout : null), tout ? `sur ${nb(tout)} demandes` : "pas encore de chiffre"),
				chiffre("Signalements", nb(somme(points("signalements"))), "faits par des joueurs"),
			),
			panneau("Fluidité", "Images par seconde. « Les plus lents » : un joueur sur dix a moins.", graphe([{ nom: "Au milieu", p: points("ips") }, { nom: "Les plus lents", p: points("ipsBas") }])),
			panneau("Fluidité par appareil", "", graphe(appareils)),
			panneau("Mémoire des appareils", "En Mo. Neuf joueurs sur dix utilisent moins.", graphe(une("Mémoire", "memoire"))),
			panneau("Mémoire des serveurs", "En Mo. Neuf serveurs sur dix utilisent moins.", graphe(une("Mémoire", "memoireServeur"))),
			panneau("Taux de plantage", "", graphe(une("Taux", "tauxPlantage"), TAUX)),
			panneau("Fermetures par manque de mémoire", "", graphe(une("Fermetures", "manqueMemoire"), { barres: true })),
			panneau("Demandes de sauvegarde", "Selon la réponse de Roblox.", rang(rates)),
			panneau("Fluidité des serveurs", "60 est le maximum.", graphe(une("Images par seconde", "ipsServeur"))),
			...(erreurs.length ? [panneau("Chiffres non reçus", "Au dernier relevé, Roblox n’a pas donné ces chiffres. Le site les redemande chaque heure.", tableau(["Question", "Raison"], erreurs.map(([q, e]) => [q, raison(e)])), 12)] : []),
		];
	}],
};
function reco() {
	const v = (cle, f = nb) => { const p = series(cle)[0]?.p.at(-1); return p ? f(p[1]) + (p[2] ? " *" : "") : "–"; };
	const d2 = (x) => nb(x, 2), l = [
		["Lancent le jeu après l’avoir vu", v("recoClic", pct), "", ""],
		["Partent en moins d’une minute", v("recoMoins1", pct), "", ""],
		["Partent entre 1 et 3 minutes", v("recoMoins3", pct), "", ""],
		["Temps joué", v("recoTemps1", d2), v("recoTemps7", d2), v("recoTemps28", d2)],
		["Vraies visites", v("recoVisites1", d2), v("recoVisites7", d2), v("recoVisites28", d2)],
		["Jours joués", "", v("recoJours7", d2), v("recoJours28", d2)],
		["Jours joués avec des amis", v("recoAmis1", d2), v("recoAmis7", d2), v("recoAmis28", d2)],
		["Jours avec un achat", v("recoAchat1", d2), v("recoAchat7", d2), v("recoAchat28", d2)],
		["Robux dépensés", v("recoRobux1", d2), v("recoRobux7", d2), v("recoRobux28", d2)],
	];
	return el("div", "", tableau(["Par joueur", "Premier jour", "Jours 2 à 7", "Jours 8 à 28"], l), el("p", "aide", "* Trop peu de joueurs pour un chiffre fiable."));
}

// Joueurs en ligne sur 7 jours, d'après les relevés.
function semaine() {
	const p = histoire.filter((x) => x[0] > Date.now() - 7 * JOUR).map((x) => [x[0], x[1]]);
	if (p.length < 6) return null;
	const c = mini(p); c.className = "";
	return el("div", "courbe", el("p", "aide", `7 derniers jours, pic à ${nb(Math.max(...p.map((x) => x[1])))}`), c);
}

// ---------- Afficher ----------
const ici = () => VUES[location.hash.slice(1)] ? location.hash.slice(1) : "apercu";
function afficher(anime) {
	const vue = ici(), page = $("vue");
	taille.disconnect(); $("bulle").hidden = true;
	page.className = "grille" + (anime ? " arrive" : "");
	page.replaceChildren(...VUES[vue][2]());
	for (const a of $("dock").children) a.toggleAttribute("aria-current", a.dataset.v === vue);
	$("dock").querySelector("[aria-current]")?.setAttribute("aria-current", "page");
	for (const b of $("periode").children) b.setAttribute("aria-pressed", Number(b.dataset.j) === periode);
	document.title = `${VUES[vue][0]}, My Bibimbap Restaurant`;
	const j = fin("joueurs");
	$("fraicheur").textContent = EXEMPLE ? "Faux chiffres, pour montrer la page" : stats?.heure ? `Relevé ${ilya(stats.heure)}${j ? `, dernier jour connu chez Roblox : ${jour(j[0])}` : ""}` : "En attente du premier relevé";
	const messages = [];
	if (EXEMPLE) messages.push(["Exemple.", " Tous ces chiffres sont inventés. ", lien("Voir les vrais chiffres", location.pathname)]);
	else if (!stats || stats.cleAbsente) messages.push(["La clé Roblox manque.", " Les stats détaillées arriveront après l’ajout du secret ROBLOX_API_KEY sur GitHub. ", lien("Voir la page avec des faux chiffres", "?exemple")]);
	else if (Date.now() - stats.heure > 12 * 3600e3) messages.push(["Relevé en retard.", ` Dernier relevé : ${ilya(stats.heure)}. Vérifier l’onglet Actions du dépôt GitHub.`]);
	else if (somme(points("joueurs")) < 50) messages.push(["Encore peu de joueurs.", " Un seul visiteur peut faire bouger ces pourcentages. À lire avec prudence."]);
	$("alerte").replaceChildren(...messages.map(([b, ...t]) => el("div", "verre", el("b", "", b), ...t)));
}
function lien(texte, vers) { const a = el("a", "", texte); a.href = vers; a.style.color = "#ffd36b"; return a; }

for (const [id, [titre, trait]] of Object.entries(VUES)) {
	const s = svg("svg", { viewBox: "0 0 24 24", "aria-hidden": "true" }); s.append(svg("path", { d: trait }));
	const a = el("a", "", s, el("span", "", titre)); a.title = titre; a.href = "#" + id; a.dataset.v = id;
	$("dock").append(a);
}
addEventListener("hashchange", () => { afficher(true); scrollTo(0, 0); $("vue").focus({ preventScroll: true }); });
$("periode").addEventListener("click", (e) => {
	const j = Number(e.target.dataset.j);
	if (j) { periode = j; localStorage.setItem("periode", j); afficher(); }
});
// La lumière des panneaux suit la souris.
$("vue").addEventListener("pointermove", (e) => {
	const p = e.target.closest(".panneau");
	if (!p) return;
	const r = p.getBoundingClientRect();
	p.style.setProperty("--mx", e.clientX - r.left + "px"); p.style.setProperty("--my", e.clientY - r.top + "px");
});

// ---------- Charger ----------
async function charger() {
	if (EXEMPLE) {
		({ stats, direct, histoire, courrier } = (await import("./exemple.js")).creer());
		enDirect = true;
		return;
	}
	const base = LOCAL ? "donnees/" : `https://raw.githubusercontent.com/${DEPOT}/donnees/`;
	const lire = (f) => fetch(`${base}${f}?t=${Math.floor(Date.now() / 60e3)}`).then((r) => r.ok ? r.json() : null).catch(() => null);
	const [a, b, c, d] = await Promise.all([lire("stats.json"), lire("direct.json"), lire("historique.json"), lire("avis.json")]);
	courrier = d ?? courrier;
	stats = a ?? stats; histoire = c ?? histoire;
	if (b && (!direct || b.heure > (direct.heure ?? 0))) direct = b;
}
// Roblox n'autorise pas la lecture directe depuis une page : roproxy.com relaie ces chiffres publics.
async function relever() {
	if (EXEMPLE) return;
	try {
		const r = await fetch(`https://games.roproxy.com/v1/games?universeIds=${UNIVERS}`, { cache: "no-store", signal: AbortSignal.timeout(10e3) });
		const j = (await r.json()).data[0];
		direct = { ...direct, heure: Date.now(), nom: j.name, enLigne: j.playing, visites: j.visits, favoris: j.favoritedCount, maj: j.updated };
		enDirect = true;
	} catch { enDirect = false; }
}
async function tout(anime) {
	$("actualiser").classList.add("tourne");
	await Promise.all([charger(), relever()]);
	$("actualiser").classList.remove("tourne");
	afficher(anime);
}
$("actualiser").addEventListener("click", () => tout());
tout(true);
// Ne pas redessiner sous les doigts : seulement l'aperçu, et seulement si la page est visible.
setInterval(async () => { if (!document.hidden) { await relever(); if (ici() === "apercu" && $("bulle").hidden) afficher(); } }, 60e3);
setInterval(() => document.hidden || tout(), 15 * 60e3);

// Les refus de Roblox, en clair.
function raison(e) {
	if (e.includes("not available for Universe")) return "Roblox ne fournit pas encore ce chiffre pour ce jeu";
	if (e.startsWith("429")) return "Trop de questions à la fois";
	if (/^5\d\d/.test(e)) return "Roblox n’a pas pu calculer ce chiffre";
	return e;
}
