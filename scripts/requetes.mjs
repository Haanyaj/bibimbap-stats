// Toutes les stats demandées à Roblox. Une ligne par question.
// Liste officielle : https://create.roblox.com/docs/en-us/cloud/guides/analytics/metrics.md
// g : pas de temps. par : découpage. filtre : { dimension: valeur }. jours : recul maximal.
const JOUR = "OneDay", TOTAL = "None";

export const REQUETES = {
	// Joueurs
	joueurs: { m: "DailyActiveUsers", g: JOUR },
	joueursGenre: { m: "DailyActiveUsers", g: JOUR, par: ["IsNewUser"] },
	mois: { m: "MonthlyActiveUsers", g: JOUR },
	uniques: { m: "UniqueUsersWithPlaySessions", g: TOTAL },
	visites: { m: "Visits", g: JOUR },
	dureeVisite: { m: "AverageSessionLengthMinutes", g: JOUR },
	tempsParJoueur: { m: "AveragePlayTimeMinutesPerDAU", g: JOUR },
	heures: { m: "TotalPlayTimeHours", g: JOUR },
	tranchesDuree: { m: "TotalSessionsEndedInBucket", g: TOTAL, par: ["SessionTimeBucket"] },
	pic: { m: "PeakConcurrentPlayers", g: JOUR, jours: 27 },
	// Retour des joueurs
	j1: { m: "ForwardD1Retention", g: JOUR },
	j7: { m: "ForwardD7Retention", g: JOUR },
	j30: { m: "ForwardD30Retention", g: JOUR },
	fidelite: { m: "DauMauStickiness", g: JOUR },
	// Qui joue
	appareils: { m: "DailyActiveUsers", g: TOTAL, par: ["Platform"] },
	pays: { m: "DailyActiveUsers", g: TOTAL, par: ["Country"], max: 15 },
	langues: { m: "DailyActiveUsers", g: TOTAL, par: ["Locale"], max: 15 },
	ages: { m: "DailyActiveUsers", g: TOTAL, par: ["AgeGroupV2"] },
	genres: { m: "DailyActiveUsers", g: TOTAL, par: ["Gender"] },
	// Découverte
	origines: { m: "UniqueUsersWithPlaySessions", g: TOTAL, par: ["AcquisitionSource"] },
	vus: { m: "UniqueUsersWithImpressions", g: JOUR },
	pageOuverte: { m: "UniqueUsersWithClicks", g: JOUR },
	ontJoue: { m: "UniqueUsersWithPlaySessions", g: JOUR },
	tauxClic: { m: "ImpressionCVR", g: JOUR },
	tauxJeu: { m: "ClickCVR", g: JOUR },
	tauxTotal: { m: "EndToEndCVR", g: JOUR },
	tauxQualifie: { m: "QualifiedEndToEndCVR", g: JOUR },
	vignettesVues: { m: "ThumbnailImpressions", g: TOTAL, par: ["ThumbnailAsset"], jours: 29 },
	vignettesTaux: { m: "ThumbnailQualifiedPTR", g: TOTAL, par: ["ThumbnailAsset"], jours: 29 },
	vignettesDuree: { m: "ThumbnailAverageSessionLengthMinutes", g: TOTAL, par: ["ThumbnailAsset"], jours: 29 },
	pubVues: { m: "SponsoredAdsImpressions", g: JOUR },
	pubClics: { m: "SponsoredAdsClicks", g: JOUR },
	pubDepense: { m: "SponsoredAdsSpendUsd", g: JOUR },
	pubCampagnesVues: { m: "SponsoredAdsImpressions", g: TOTAL, par: ["CampaignId"] },
	pubCampagnesClics: { m: "SponsoredAdsClicks", g: TOTAL, par: ["CampaignId"] },
	pubCampagnesDepense: { m: "SponsoredAdsSpendUsd", g: TOTAL, par: ["CampaignId"] },
	// Robux
	robux: { m: "DailyRevenue", g: JOUR },
	robuxSource: { m: "DailyRevenue", g: TOTAL, par: ["RevenueSource"] },
	robuxArticles: { m: "ItemMonetizationRevenue", g: TOTAL, par: ["ProductKey"] },
	acheteurs: { m: "PayingUsers", g: JOUR },
	tauxAcheteurs: { m: "PayingUsersCVR", g: JOUR },
	robuxParJoueur: { m: "AverageRevenuePerUser", g: JOUR },
	robuxParAcheteur: { m: "AverageRevenuePerPayingUser", g: JOUR },
	// Économie du jeu
	piecesFlux: { m: "EconomyTransactionAmount", g: JOUR, par: ["FlowType"], filtre: { CurrencyType: "Pieces" } },
	piecesObjets: { m: "EconomyTransactionAmount", g: TOTAL, par: ["FlowType", "ItemSku"], filtre: { CurrencyType: "Pieces" } },
	piecesSolde: { m: "EconomyAverageWalletBalance", g: TOTAL, par: ["CustomField1"], filtre: { CurrencyType: "Pieces" } },
	// Événements du jeu (src/server/Suivi.luau)
	...evenement("Temps_etape", { tempsEtape: ["AvgValue", 1], tempsNombre: ["Count", 1] }),
	tempsVersion: { m: "CustomEventAvgValue", g: TOTAL, par: ["CustomField1", "CustomField2"], filtre: { CustomEventName: "Temps_etape" } },
	...evenement("Scene_reve", { sceneFin: ["SumValue", 1] }),
	...evenement("Courses_payees", { coursesMoyen: ["SumValue", 1] }),
	...evenement("Pique_nique", { piquenique: ["SumValue", 1] }),
	...evenement("Plat_prepare", { platsParRecette: ["Count", 1], platsNote: ["AvgValue", 1], platsGeste: ["Count", 2] }),
	...evenement("Client_parti", { partisEtape: ["SumValue", 1], partisSalle: ["SumValue", 2] }),
	...evenement("Blocage", { blocages: ["SumValue", 1] }),
	...evenement("Page_ouverte", { pages: ["SumValue", 1] }),
	...evenement("Lecon_lue", { lecons: ["SumValue", 1] }),
	...evenement("Temps_lieu", { lieux: ["SumValue", 1] }),
	...evenement("Fin_visite", { finLieu: ["Count", 1], finAction: ["Count", 2], finNiveau: ["Count", 3] }),
	...evenement("Critique", { critiqueNombre: ["Count"], critiqueNote: ["AvgValue"] }),
	...evenement("Mauvais_payeur", { mauvaisPayeurs: ["SumValue", 1] }),
	// Technique
	ips: { m: "ClientFpsP50", g: JOUR, jours: 27 },
	ipsBas: { m: "ClientFpsP10", g: JOUR, jours: 27 },
	ipsAppareil: { m: "ClientFpsP50", g: JOUR, par: ["Platform"], jours: 27 },
	memoire: { m: "ClientMemoryUsageP90", g: JOUR, jours: 27 },
	plantages: { m: "ClientCrashCount", g: JOUR, jours: 27 },
	tauxPlantage: { m: "ClientCrashRate15m", g: JOUR, jours: 27 },
	manqueMemoire: { m: "OomUnexpectedExits", g: JOUR, jours: 27 },
	ipsServeur: { m: "ServerFrameRateP50", g: JOUR, jours: 27 },
	memoireServeur: { m: "MemoryUsageP90", g: JOUR, jours: 27 },
	plantagesServeur: { m: "ServerCrashCount", g: JOUR, jours: 27 },
	sauvegardes: { m: "DataStoreRequestsByStatus", g: JOUR, par: ["DataStoreStatus"], jours: 27 },
	signalements: { m: "TotalAbuseReports", g: JOUR },
	// Ce que Roblox regarde pour recommander le jeu
	recoClic: { m: "RFYPlayThroughRate", g: JOUR },
	recoMoins1: { m: "RFYDuration0To60", g: JOUR },
	recoMoins3: { m: "RFYDuration61To180", g: JOUR },
	...reco("Playtime", "recoTemps"),
	...reco("QualifiedPlaySessions", "recoVisites"),
	...reco("CoplayDays", "recoAmis"),
	...reco("RobuxSpend", "recoRobux"),
	recoJours7: { m: "RFYD2To7PlayDays", g: JOUR },
	recoJours28: { m: "RFYD8To28PlayDays", g: JOUR },
	recoAchat1: { m: "RFYD1SpendDay", g: JOUR },
	recoAchat7: { m: "RFYD2To7SpendDays", g: JOUR },
	recoAchat28: { m: "RFYD8To28SpendDays", g: JOUR },
};

function evenement(nom, liste) {
	return Object.fromEntries(Object.entries(liste).map(([cle, [mesure, champ]]) => [cle, {
		m: "CustomEvent" + mesure, g: TOTAL, filtre: { CustomEventName: nom }, ...(champ ? { par: ["CustomField" + champ] } : {}),
	}]));
}
function reco(nom, cle) {
	return { [cle + 1]: { m: "RFYD1" + nom, g: JOUR }, [cle + 7]: { m: "RFYD2To7" + nom, g: JOUR }, [cle + 28]: { m: "RFYD8To28" + nom, g: JOUR } };
}
