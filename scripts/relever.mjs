// Relevé des stats Roblox, lancé par la GitHub Action. Usage : node scripts/relever.mjs <dossier>
// Écrit direct.json, historique.json, stats.json et avis.json. La clé ROBLOX_API_KEY vient d'un secret chiffré
// de GitHub : elle ne part que vers apis.roblox.com et n'est écrite dans aucun fichier.
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { join } from "node:path";
import { REQUETES } from "./requetes.mjs";

const UNIVERS = "10794111897";
const LANCEMENT = Date.parse("2026-12-24T00:00:00Z");
const DOSSIER = process.argv[2] || "donnees";
const CLE = (process.env.ROBLOX_API_KEY || "").trim();
const API = process.env.API_ESSAI || "https://apis.roblox.com/analytics-query-api/"; // API_ESSAI : essais locaux
const ECART = Number(process.env.ECART_ESSAI ?? 2200); // Roblox accepte 30 questions par minute
const CLE_AVIS = (process.env.ROBLOX_CLE_AVIS || "").trim(); // une autre clé, qui lit seulement le magasin Avis_v1
const API_AVIS = process.env.API_AVIS_ESSAI || "https://apis.roblox.com/datastores/v1/";
const AVIS_MAX = 500, ECART_AVIS = 250; // la limite de Roblox est partagée avec les serveurs du jeu
let prochaine = 0;
const JOUR = 86400e3, MAINTENANT = Date.now();

const attendre = (ms) => new Promise((r) => setTimeout(r, ms));
const iso = (t) => new Date(t).toISOString().replace(/\.\d{3}Z$/, "Z");
const lire = (nom, defaut) => readFile(join(DOSSIER, nom), "utf8").then(JSON.parse).catch(() => defaut);
const ecrire = (nom, x) => writeFile(join(DOSSIER, nom), JSON.stringify(x));

await mkdir(DOSSIER, { recursive: true });
let echec = false;
await releverDirect().catch((e) => { echec = true; console.error("Stats publiques :", e.message); });
await releverStats().catch((e) => { echec = true; console.error("Stats privées :", e.message); });
await releverAvis().catch((e) => { echec = true; console.error("Avis :", e.message); });
if (echec) process.exitCode = 1;

// Chiffres publics, sans clé.
async function releverDirect() {
	const demander = async (url) => {
		const r = await fetch(url, { headers: { Accept: "application/json" }, signal: AbortSignal.timeout(20e3) });
		if (!r.ok) throw new Error(`${r.status} ${url}`);
		return (await r.json()).data?.[0];
	};
	const jeu = await demander(`https://games.roblox.com/v1/games?universeIds=${UNIVERS}`);
	if (!jeu) throw new Error("jeu introuvable");
	const votes = await demander(`https://games.roblox.com/v1/games/votes?universeIds=${UNIVERS}`).catch(() => null);
	const icone = await demander(`https://thumbnails.roblox.com/v1/games/icons?universeIds=${UNIVERS}&size=150x150&format=Png`).catch(() => null);
	await ecrire("direct.json", {
		heure: MAINTENANT, lieu: jeu.rootPlaceId, nom: jeu.name, enLigne: jeu.playing ?? 0, visites: jeu.visits ?? 0,
		favoris: jeu.favoritedCount ?? 0, maj: jeu.updated, pour: votes?.upVotes ?? null, contre: votes?.downVotes ?? null, icone: icone?.imageUrl ?? null,
	});
	// Une ligne : [heure, en ligne, visites, favoris]
	const histoire = (await lire("historique.json", [])).filter((l) => MAINTENANT - l[0] < 90 * JOUR);
	histoire.push([MAINTENANT, jeu.playing ?? 0, jeu.visits ?? 0, jeu.favoritedCount ?? 0]);
	await ecrire("historique.json", histoire);
}

// Espace les questions, toutes files confondues.
async function attendreSonTour() {
	const depart = Math.max(Date.now(), prochaine);
	prochaine = depart + ECART;
	await attendre(depart - Date.now());
}

// Une question à Roblox. Les réponses longues se lisent en plusieurs fois.
async function interroger(chemin, corps) {
	const tetes = { "x-api-key": CLE, "Content-Type": "application/json", Accept: "application/json" };
	let url = `${API}v1/universes/${UNIVERS}/${chemin}`;
	let options = { method: "POST", headers: tetes, body: JSON.stringify(corps) };
	let essais = 0, pannes = 0;
	for (let tour = 0; tour < 40; tour++) {
		if (options.method === "POST") await attendreSonTour();
		const r = await fetch(url, { ...options, signal: AbortSignal.timeout(30e3) });
		const x = await r.json().catch(() => ({}));
		const trop = r.status === 429 && x.error?.code !== 3000; // 3000 : question trop grosse, inutile d'insister
		if (trop && essais < 4) {
			essais++;
			await attendre((Number(r.headers.get("retry-after")) || 15 * essais) * 1000);
			continue;
		}
		// Une vraie panne passe vite. Si elle dure, le relevé suivant reposera la question.
		if (r.status >= 500 && !pannes++) {
			await attendre(3000);
			continue;
		}
		if (!r.ok || x.error) throw Object.assign(new Error(`${r.status} ${x.error?.message || x.message || ""}`.trim()), { statut: r.status });
		if (x.done) return x.response?.values ?? [];
		if (!x.path) throw new Error("réponse sans suite");
		url = API + x.path.replace(/^\//, "");
		options = { headers: tetes };
		await attendre(1500);
	}
	throw new Error("réponse trop longue à venir");
}

async function releverStats() {
	const avant = await lire("stats.json", null);
	if (!CLE) {
		if (!avant) await ecrire("stats.json", { cleAbsente: true });
		console.log("::warning::Le secret ROBLOX_API_KEY est absent : seuls les chiffres publics sont relevés.");
		return;
	}
	const aujourdhui = Math.floor(MAINTENANT / JOUR) * JOUR;
	const fin = iso(MAINTENANT - (MAINTENANT % 3600e3));
	const debut = (jours = 90) => Math.max(LANCEMENT, aujourdhui - jours * JOUR);
	const poser = async (q) => {
		const corps = { metric: q.m, granularity: q.g, startTime: iso(debut(q.jours)), endTime: fin };
		if (q.par) corps.breakdown = q.par;
		if (q.max) corps.limit = q.max;
		if (q.filtre) corps.filter = Object.entries(q.filtre).map(([dimension, v]) => ({ dimension, values: [v], operation: "In" }));
		// Une série par valeur : { c: [valeurs du découpage], p: [[jour, valeur, 1 si peu fiable]] }
		return (await interroger("metrics", corps)).map((s) => ({
			c: (s.breakdowns ?? []).map((b) => b.displayValue ?? b.value ?? ""),
			...(s.breakdowns?.[0]?.dimension === "FunnelStep" ? { n: Number(s.breakdowns[0].value) } : {}),
			p: (s.dataPoints ?? []).filter((p) => p.value != null).map((p) => [Date.parse(p.time), p.value, ...(p.status === "NotStatisticallySignificant" ? [1] : [])]),
		}));
	};

	const mesures = {}, erreurs = {};
	let refus = 0;
	const file = Object.entries(REQUETES);
	const noter = async (cle, q) => {
		try {
			mesures[cle] = await poser(q);
		} catch (e) {
			erreurs[cle] = String(e.message).slice(0, 160);
			if (avant?.mesures?.[cle]) mesures[cle] = avant.mesures[cle]; // on garde le dernier chiffre connu
			if (e.statut === 401 || e.statut === 403) refus++;
		}
	};
	// La première question vérifie la clé : inutile de poser les autres si elle est refusée.
	await noter(...file.shift());
	if (refus) throw new Error(`Roblox refuse la clé (${Object.values(erreurs)[0]}). Vérifier le droit universe.analytics:read et l'univers ${UNIVERS}.`);

	// Les entonnoirs portent le nom que Roblox leur donne : on le lui demande.
	try {
		const noms = await interroger("dimension-values", { metric: "FunnelUserTotalCount", dimensions: ["FunnelName"], startTime: iso(debut()), endTime: fin });
		for (const { value } of noms[0]?.values ?? []) file.push([`entonnoir:${value}`, { m: "FunnelUserTotalCount", g: "None", par: ["FunnelStep"], filtre: { FunnelName: value } }]);
	} catch (e) {
		erreurs.entonnoirs = String(e.message).slice(0, 160);
	}
	const ouvrier = async () => { for (let x; (x = file.shift()); ) await noter(...x); };
	await Promise.all([ouvrier(), ouvrier(), ouvrier(), ouvrier()]);
	if (Object.keys(REQUETES).every((cle) => erreurs[cle])) throw new Error(`aucune réponse (${Object.values(erreurs)[0]})`);
	await ecrire("stats.json", { heure: MAINTENANT, debut: debut(), mesures, erreurs });
	console.log(`${Object.keys(mesures).length} stats enregistrées, ${Object.keys(erreurs).length} en erreur`);
	for (const [cle, e] of Object.entries(erreurs)) console.log(`::warning::${cle} : ${e}`);
}

// Les lettres au facteur, rangées par src/server/Courrier.luau sous `<genre>/User_<numéro>/<heure>`.
// Le fichier est public : le numéro du joueur n'y est jamais écrit, ni dans le journal.
async function releverAvis() {
	if (!CLE_AVIS) return console.log("::warning::Le secret ROBLOX_CLE_AVIS est absent : les avis ne sont pas relevés.");
	const demander = async (chemin, params) => {
		const url = `${API_AVIS}universes/${UNIVERS}/standard-datastores/datastore/entries${chemin}?${new URLSearchParams({ datastoreName: "Avis_v1", ...params })}`;
		for (let essai = 1; ; essai++) {
			await attendre(ECART_AVIS);
			const r = await fetch(url, { headers: { "x-api-key": CLE_AVIS }, signal: AbortSignal.timeout(20e3) });
			if (r.ok) return r.json();
			if ((r.status !== 429 && r.status < 500) || essai === 4) throw Object.assign(new Error(`${r.status} de Roblox`), { statut: r.status });
			await attendre((Number(r.headers.get("retry-after")) || 5 * essai) * 1000);
		}
	};
	const cles = [];
	let cursor = "";
	do {
		const page = await demander("", { limit: 100, ...(cursor ? { cursor } : {}) });
		for (const { key } of page.keys ?? []) {
			const m = /^(avis|bug|idee)\/User_\d+\/(\d+)$/.exec(key);
			if (m) cles.push({ key, genre: m[1], heure: Number(m[2]) * 1000 });
		}
		cursor = page.nextPageCursor;
	} while (cursor);
	cles.sort((a, b) => b.heure - a.heure);
	const lettres = [];
	for (const { key, genre, heure } of cles.slice(0, AVIS_MAX)) {
		try {
			const x = await demander("/entry", { entryKey: key });
			lettres.push({ genre, heure, note: x.note ?? null, texte: String(x.texte ?? ""), version: x.version ?? null });
		} catch (e) {
			if (e.statut !== 404) throw e; // 404 : lettre effacée entre-temps
		}
	}
	await ecrire("avis.json", { heure: MAINTENANT, total: cles.length, lettres });
	console.log(`${lettres.length} lettres enregistrées sur ${cles.length}`);
}
