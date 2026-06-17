interface Env {
  ASSETS: {
    fetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response>;
  };
  ONISEP_EMAIL: string;
  ONISEP_PASSWORD: string;
  GEMINI_API_KEY: string;
  GEMINI_MODEL?: string;
}

type OnisepTokenCache = {
  token: string;
  expiresAtMs: number;
};

type EducationEstablishment = {
  id: string;
  name: string;
  type: string;
  city: string;
  postalCode: string;
};

type EducationFormation = {
  id: string;
  title: string;
  institution: string;
  city: string;
  region: string;
  department: string;
  domain: string;
  level: string;
  duration: string;
  mode: string;
  summary: string;
  admission: string;
  highlights: string[];
  careers: string[];
  keywords: string[];
  targetStages: string[];
  latitude: number;
  longitude: number;
  sourceUrl: string;
  establishmentUrl: string;
  trackLabels: string[];
  certificationLabels: string[];
};

type ParcoursupRecord = {
  annee?: string;
  etab_uai?: string;
  etab_nom?: string;
  tc?: string;
  tf?: string[];
  nm?: string[];
  fl?: string[];
  app?: string[];
  int?: string[] | null;
  amg?: string[] | null;
  aut?: string[] | null;
  region?: string;
  departement?: string;
  commune?: string;
  fiche?: string | null;
  dataviz?: string | null;
  etab_url?: string | null;
  etab_gps?: {
    lon?: number;
    lat?: number;
  } | null;
  gti?: string;
  gta?: string;
  code_formation?: string;
};

type LatestYearCache = {
  year: string;
  expiresAtMs: number;
};

type ChatRole = "user" | "model";

type ChatMessage = {
  role: ChatRole;
  text: string;
};

type ChatProfileContext = {
  firstName?: string;
  schoolYear?: string;
  establishmentName?: string;
  establishmentCity?: string;
  interestTags?: string[];
  interests?: string;
  desiredCareerTags?: string[];
  desiredCareers?: string;
};

type ChatFormationContext = {
  title?: string;
  institution?: string;
  city?: string;
  region?: string;
  domain?: string;
  level?: string;
  summary?: string;
};

let onisepTokenCache: OnisepTokenCache | null = null;
let latestParcoursupYearCache: LatestYearCache | null = null;

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname === "/api/health") {
      return Response.json({
        ok: true,
        runtime: "cloudflare-workers",
        timestamp: new Date().toISOString(),
      });
    }

    if (url.pathname === "/api/onisep/auth-status") {
      try {
        const token = await getOnisepToken(env);

        return Response.json({
          ok: true,
          provider: "onisep",
          expiresAt: new Date(token.expiresAtMs).toISOString(),
        });
      } catch (error) {
        return Response.json(
          {
            ok: false,
            provider: "onisep",
            error: error instanceof Error ? error.message : "Unable to authenticate with Onisep.",
          },
          { status: 500 },
        );
      }
    }

    if (url.pathname === "/api/education/establishments") {
      const query = url.searchParams.get("q")?.trim() ?? "";

      if (query.length < 2) {
        return Response.json({
          ok: true,
          results: [],
        });
      }

      try {
        const results = await searchEducationEstablishments(query);

        return Response.json({
          ok: true,
          results,
        });
      } catch (error) {
        return Response.json(
          {
            ok: false,
            error:
              error instanceof Error
                ? error.message
                : "Unable to search education establishments.",
          },
          { status: 500 },
        );
      }
    }

    if (url.pathname === "/api/education/formations") {
      const query = url.searchParams.get("q")?.trim() ?? "";
      const region = url.searchParams.get("region")?.trim() ?? "";
      const domain = url.searchParams.get("domain")?.trim() ?? "";
      const level = url.searchParams.get("level")?.trim() ?? "";
      const offset = Number.parseInt(url.searchParams.get("offset") ?? "0", 10);
      const limit = Number.parseInt(url.searchParams.get("limit") ?? "24", 10);

      try {
        const result = await searchEducationFormations({
          query,
          region,
          domain,
          level,
          offset: Number.isFinite(offset) ? offset : 0,
          limit: Number.isFinite(limit) ? limit : 24,
        });

        return Response.json({
          ok: true,
          ...result,
        });
      } catch (error) {
        return Response.json(
          {
            ok: false,
            error:
              error instanceof Error ? error.message : "Unable to search education formations.",
          },
          { status: 500 },
        );
      }
    }

    if (url.pathname === "/api/education/formation-detail") {
      const formationId = url.searchParams.get("id")?.trim() ?? "";

      if (!formationId) {
        return Response.json(
          {
            ok: false,
            error: "Missing formation id.",
          },
          { status: 400 },
        );
      }

      try {
        const formation = await getEducationFormationById(formationId);

        if (!formation) {
          return Response.json(
            {
              ok: false,
              error: "Formation not found.",
            },
            { status: 404 },
          );
        }

        return Response.json({
          ok: true,
          formation,
        });
      } catch (error) {
        return Response.json(
          {
            ok: false,
            error:
              error instanceof Error ? error.message : "Unable to load formation detail.",
          },
          { status: 500 },
        );
      }
    }

    if (url.pathname === "/api/chat/gemini") {
      if (request.method !== "POST") {
        return Response.json(
          {
            ok: false,
            error: "Method not allowed.",
          },
          { status: 405 },
        );
      }

      try {
        const payload = (await request.json()) as {
          messages?: ChatMessage[];
          profile?: ChatProfileContext;
          formation?: ChatFormationContext | null;
        };

        const messages = normalizeChatMessages(payload.messages);
        if (messages.length === 0) {
          return Response.json(
            {
              ok: false,
              error: "No chat message provided.",
            },
            { status: 400 },
          );
        }

        const reply = await generateGeminiChatResponse(env, {
          messages,
          profile: payload.profile,
          formation: payload.formation ?? null,
        });

        return Response.json({
          ok: true,
          reply,
        });
      } catch (error) {
        return Response.json(
          {
            ok: false,
            error: error instanceof Error ? error.message : "Unable to generate chat response.",
          },
          { status: 500 },
        );
      }
    }

    return env.ASSETS.fetch(request);
  },
};

async function getOnisepToken(env: Env) {
  if (!env.ONISEP_EMAIL || !env.ONISEP_PASSWORD) {
    throw new Error("Missing ONISEP_EMAIL or ONISEP_PASSWORD secret.");
  }

  if (onisepTokenCache && Date.now() < onisepTokenCache.expiresAtMs - 60_000) {
    return onisepTokenCache;
  }

  const response = await fetch("https://api.opendata.onisep.fr/api/1.0/login", {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: new URLSearchParams({
      email: env.ONISEP_EMAIL,
      password: env.ONISEP_PASSWORD,
    }),
  });

  if (!response.ok) {
    throw new Error(`Onisep login failed with status ${response.status}.`);
  }

  const data = (await response.json()) as { token?: string };
  if (!data.token) {
    throw new Error("Onisep login response did not include a token.");
  }

  const expiresAtMs = getJwtExpiration(data.token) ?? Date.now() + 23 * 60 * 60 * 1000;

  onisepTokenCache = {
    token: data.token,
    expiresAtMs,
  };

  return onisepTokenCache;
}

function getJwtExpiration(token: string) {
  const [, payload] = token.split(".");
  if (!payload) {
    return null;
  }

  try {
    const json = JSON.parse(decodeBase64Url(payload)) as { exp?: number };
    if (!json.exp) {
      return null;
    }

    return json.exp * 1000;
  } catch {
    return null;
  }
}

function decodeBase64Url(value: string) {
  const normalized = value.replace(/-/g, "+").replace(/_/g, "/");
  const padded = normalized.padEnd(Math.ceil(normalized.length / 4) * 4, "=");
  return atob(padded);
}

async function searchEducationEstablishments(query: string): Promise<EducationEstablishment[]> {
  const response = await fetch(
    "https://data.education.gouv.fr/api/explore/v2.1/catalog/datasets/fr-en-annuaire-education/records?" +
      new URLSearchParams({
        limit: "8",
        select:
          "identifiant_de_l_etablissement,nom_etablissement,type_etablissement,nom_commune,code_postal",
        where: `search(nom_etablissement, "${escapeForWhereClause(query)}")`,
      }),
    {
      headers: {
        Accept: "application/json",
        "Accept-Encoding": "identity",
      },
    },
  );

  if (!response.ok) {
    throw new Error(`Education directory search failed with status ${response.status}.`);
  }

  const data = (await response.json()) as {
    results?: Array<{
      identifiant_de_l_etablissement?: string;
      nom_etablissement?: string;
      type_etablissement?: string;
      nom_commune?: string;
      code_postal?: string;
    }>;
  };

  return (data.results ?? []).map((item) => ({
    id: item.identifiant_de_l_etablissement ?? "",
    name: item.nom_etablissement ?? "",
    type: item.type_etablissement ?? "",
    city: item.nom_commune ?? "",
    postalCode: item.code_postal ?? "",
  }));
}

function escapeForWhereClause(value: string) {
  return value.replace(/\\/g, "\\\\").replace(/"/g, '\\"');
}

async function getLatestParcoursupYear() {
  if (
    latestParcoursupYearCache &&
    Date.now() < latestParcoursupYearCache.expiresAtMs
  ) {
    return latestParcoursupYearCache.year;
  }

  const response = await fetch(
    "https://data.enseignementsup-recherche.gouv.fr/api/explore/v2.1/catalog/datasets/fr-esr-cartographie_formations_parcoursup/records?" +
      new URLSearchParams({
        limit: "1",
        select: "annee",
        order_by: "annee desc",
      }),
    {
      headers: {
        Accept: "application/json",
        "Accept-Encoding": "identity",
      },
    },
  );

  if (!response.ok) {
    throw new Error(`Parcoursup latest year lookup failed with status ${response.status}.`);
  }

  const data = (await response.json()) as { results?: Array<{ annee?: string }> };
  const year = data.results?.[0]?.annee;

  if (!year) {
    throw new Error("Parcoursup latest year lookup returned no year.");
  }

  latestParcoursupYearCache = {
    year,
    expiresAtMs: Date.now() + 6 * 60 * 60 * 1000,
  };

  return year;
}

async function searchEducationFormations(params: {
  query: string;
  region: string;
  domain: string;
  level: string;
  offset: number;
  limit: number;
}) {
  const year = await getLatestParcoursupYear();
  const whereClauses = [`annee = "${escapeForWhereClause(year)}"`];

  if (params.query) {
    const escapedQuery = escapeForWhereClause(params.query);
    whereClauses.push(
      `(` +
        [
          `search(nm, "${escapedQuery}")`,
          `search(fl, "${escapedQuery}")`,
          `search(etab_nom, "${escapedQuery}")`,
          `search(commune, "${escapedQuery}")`,
          `search(region, "${escapedQuery}")`,
        ].join(" or ") +
        `)`,
    );
  }

  if (params.region) {
    whereClauses.push(`region = "${escapeForWhereClause(params.region)}"`);
  }

  if (params.domain) {
    const escapedDomain = escapeForWhereClause(params.domain);
    whereClauses.push(`(search(fl, "${escapedDomain}") or search(nm, "${escapedDomain}"))`);
  }

  if (params.level) {
    const escapedLevel = escapeForWhereClause(params.level);
    whereClauses.push(`(search(tf, "${escapedLevel}") or search(fl, "${escapedLevel}") or search(nm, "${escapedLevel}"))`);
  }

  const response = await fetch(
    "https://data.enseignementsup-recherche.gouv.fr/api/explore/v2.1/catalog/datasets/fr-esr-cartographie_formations_parcoursup/records?" +
      new URLSearchParams({
        limit: String(Math.min(Math.max(params.limit, 1), 60)),
        offset: String(Math.max(params.offset, 0)),
        order_by: "etab_nom asc",
        where: whereClauses.join(" and "),
      }),
    {
      headers: {
        Accept: "application/json",
        "Accept-Encoding": "identity",
      },
    },
  );

  if (!response.ok) {
    throw new Error(`Formation search failed with status ${response.status}.`);
  }

  const data = (await response.json()) as {
    total_count?: number;
    results?: ParcoursupRecord[];
  };

  const formations = (data.results ?? []).map(mapParcoursupRecordToFormation);

  return {
    year,
    totalCount: data.total_count ?? formations.length,
    formations,
  };
}

async function getEducationFormationById(formationId: string) {
  const identity = parseFormationId(formationId);
  if (!identity) {
    throw new Error("Invalid formation id.");
  }

  const whereClauses = [
    `annee = "${escapeForWhereClause(identity.annee)}"`,
    `gta = "${escapeForWhereClause(identity.gta)}"`,
  ];

  if (identity.gti) {
    whereClauses.push(`gti = "${escapeForWhereClause(identity.gti)}"`);
  }

  if (identity.etabUai) {
    whereClauses.push(`etab_uai = "${escapeForWhereClause(identity.etabUai)}"`);
  }

  const response = await fetch(
    "https://data.enseignementsup-recherche.gouv.fr/api/explore/v2.1/catalog/datasets/fr-esr-cartographie_formations_parcoursup/records?" +
      new URLSearchParams({
        limit: "1",
        where: whereClauses.join(" and "),
      }),
    {
      headers: {
        Accept: "application/json",
        "Accept-Encoding": "identity",
      },
    },
  );

  if (!response.ok) {
    throw new Error(`Formation detail failed with status ${response.status}.`);
  }

  const data = (await response.json()) as { results?: ParcoursupRecord[] };
  const record = data.results?.[0];
  return record ? mapParcoursupRecordToFormation(record) : null;
}

function mapParcoursupRecordToFormation(record: ParcoursupRecord): EducationFormation {
  const title = record.nm?.[0] ?? record.fl?.[0] ?? record.etab_nom ?? "Formation";
  const labels = [...(record.fl ?? []), ...(record.nm ?? [])];
  const domain = inferDomain(labels);
  const level = inferLevel(record.tf ?? [], labels);
  const mode = inferMode(record.app ?? [], record.amg ?? []);
  const summary = [
    record.fl?.slice(0, 2).join(" · "),
    record.tc,
    record.aut?.[0] ?? null,
  ]
    .filter((value): value is string => Boolean(value))
    .join(" — ");

  return {
    id: buildFormationId(record),
    title,
    institution: record.etab_nom ?? "Etablissement inconnu",
    city: record.commune ?? "",
    region: record.region ?? "",
    department: record.departement ?? "",
    domain,
    level,
    duration: inferDuration(level),
    mode,
    summary: summary || "Formation referencee dans la cartographie Parcoursup.",
    admission: `Formation Parcoursup ${record.annee ?? ""} referencee pour ${record.etab_nom ?? "cet etablissement"}.`,
    highlights: dedupeStrings([
      ...(record.fl ?? []),
      ...(record.amg ?? []),
      ...(record.app ?? []),
    ]).slice(0, 6),
    careers: inferCareers(labels, domain),
    keywords: extractKeywords(labels, domain),
    targetStages: inferTargetStages(level),
    latitude: record.etab_gps?.lat ?? 0,
    longitude: record.etab_gps?.lon ?? 0,
    sourceUrl: record.fiche ?? "",
    establishmentUrl: record.etab_url ?? "",
    trackLabels: record.fl ?? [],
    certificationLabels: record.tf ?? [],
  };
}

function buildFormationId(record: ParcoursupRecord) {
  return [
    record.annee ?? "",
    record.gta ?? "",
    record.gti ?? "",
    record.etab_uai ?? "",
  ].join("__");
}

function parseFormationId(formationId: string) {
  const [annee, gta, gti, etabUai] = formationId.split("__");
  if (!annee || !gta) {
    return null;
  }

  return {
    annee,
    gta,
    gti,
    etabUai,
  };
}

function inferLevel(certificationLabels: string[], labels: string[]) {
  const haystack = [...certificationLabels, ...labels].join(" ").toLowerCase();

  if (haystack.includes("bts")) {
    return "Bac + 2";
  }
  if (haystack.includes("but")) {
    return "Bac + 3";
  }
  if (haystack.includes("licence")) {
    return "Bac + 3";
  }
  if (haystack.includes("ingénieur") || haystack.includes("ingenieur")) {
    return "Bac + 5";
  }
  if (haystack.includes("master")) {
    return "Bac + 5";
  }
  if (haystack.includes("cpge")) {
    return "Bac + 2";
  }

  return certificationLabels[0] ?? "Post-bac";
}

function inferDuration(level: string) {
  switch (level) {
    case "Bac + 2":
      return "2 ans";
    case "Bac + 3":
      return "3 ans";
    case "Bac + 5":
      return "5 ans";
    default:
      return "Variable";
  }
}

function inferMode(appLabels: string[], arrangementLabels: string[]) {
  if (appLabels.some((label) => label.toLowerCase().includes("apprentissage"))) {
    return "Alternance";
  }

  if (arrangementLabels.some((label) => label.toLowerCase().includes("distance"))) {
    return "Distance";
  }

  return "Initial";
}

function inferDomain(labels: string[]) {
  const haystack = labels.join(" ").toLowerCase();

  if (haystack.includes("informat")) {
    return "Informatique";
  }
  if (haystack.includes("électri") || haystack.includes("electri") || haystack.includes("industri")) {
    return "Ingenierie";
  }
  if (haystack.includes("biolog") || haystack.includes("sant")) {
    return "Sante";
  }
  if (haystack.includes("gestion") || haystack.includes("commerce")) {
    return "Commerce";
  }
  if (haystack.includes("design") || haystack.includes("art")) {
    return "Design";
  }
  if (haystack.includes("droit")) {
    return "Droit";
  }
  if (haystack.includes("tourisme")) {
    return "Tourisme";
  }
  if (haystack.includes("environ")) {
    return "Environnement";
  }
  if (haystack.includes("psycholog")) {
    return "Psychologie";
  }

  return "General";
}

function inferCareers(labels: string[], domain: string) {
  const haystack = labels.join(" ").toLowerCase();

  if (haystack.includes("informat")) {
    return ["Ingenieur logiciel", "Data analyst", "Developpeur"];
  }
  if (haystack.includes("électri") || haystack.includes("electri")) {
    return ["Ingenieur systemes", "Automaticien", "Technicien superieur"];
  }
  if (domain === "Commerce") {
    return ["Chef de projet", "Commercial", "Entrepreneur"];
  }
  if (domain === "Sante") {
    return ["Professionnel de sante", "Chercheur", "Coordinateur de soins"];
  }
  if (domain === "Design") {
    return ["UX designer", "Designer produit", "Directeur artistique"];
  }

  return ["Poursuite d'etudes", "Insertion professionnelle", "Specialisation"];
}

function inferTargetStages(level: string) {
  switch (level) {
    case "Bac + 2":
      return ["lycee", "bac-pro-cap", "college"];
    case "Bac + 3":
      return ["lycee", "bac-pro-cap", "bts", "college"];
    case "Bac + 5":
      return ["lycee", "bts", "but-licence", "master"];
    default:
      return ["general"];
  }
}

function extractKeywords(labels: string[], domain: string) {
  return dedupeStrings(
    [
      domain,
      ...labels
        .join(" ")
        .split(/[^a-zA-ZÀ-ÿ0-9+]+/)
        .filter((item) => item.length >= 4),
    ].map((item) => item.toLowerCase()),
  ).slice(0, 12);
}

function dedupeStrings(values: string[]) {
  return Array.from(new Set(values.filter((value) => value.trim().length > 0)));
}

function normalizeChatMessages(value: unknown): ChatMessage[] {
  if (!Array.isArray(value)) {
    return [];
  }

  return value
    .filter((item): item is { role?: unknown; text?: unknown } => typeof item === "object" && item !== null)
    .map((item) => ({
      role: (item.role === "model" ? "model" : "user") as ChatRole,
      text: typeof item.text === "string" ? item.text.trim() : "",
    }))
    .filter((item) => item.text.length > 0)
    .slice(-12);
}

async function generateGeminiChatResponse(
  env: Env,
  context: {
    messages: ChatMessage[];
    profile?: ChatProfileContext;
    formation: ChatFormationContext | null;
  },
) {
  if (!env.GEMINI_API_KEY) {
    throw new Error("Missing GEMINI_API_KEY secret.");
  }

  const model = env.GEMINI_MODEL?.trim() || "gemini-3.5-flash";
  const systemInstruction = buildChatSystemInstruction(context.profile, context.formation);

  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": env.GEMINI_API_KEY,
      },
      body: JSON.stringify({
        systemInstruction: {
          parts: [{ text: systemInstruction }],
        },
        contents: context.messages.map((message) => ({
          role: message.role,
          parts: [{ text: message.text }],
        })),
        generationConfig: {
          temperature: 0.5,
          topP: 0.9,
          maxOutputTokens: 700,
        },
      }),
    },
  );

  if (!response.ok) {
    const body = await response.text();
    throw new Error(`Gemini request failed with status ${response.status}: ${body}`);
  }

  const data = (await response.json()) as {
    candidates?: Array<{
      content?: {
        parts?: Array<{
          text?: string;
        }>;
      };
    }>;
  };

  const reply = data.candidates?.[0]?.content?.parts
    ?.map((part) => part.text ?? "")
    .join("")
    .trim();

  if (!reply) {
    throw new Error("Gemini returned an empty response.");
  }

  return reply;
}

function buildChatSystemInstruction(
  profile?: ChatProfileContext,
  formation?: ChatFormationContext | null,
) {
  const profileSummary = [
    profile?.firstName ? `Prenom: ${profile.firstName}` : null,
    profile?.schoolYear ? `Niveau: ${profile.schoolYear}` : null,
    profile?.establishmentName ? `Etablissement: ${profile.establishmentName}` : null,
    profile?.establishmentCity ? `Ville: ${profile.establishmentCity}` : null,
    profile?.interestTags?.length ? `Interets: ${profile.interestTags.join(", ")}` : null,
    profile?.interests ? `Interets libres: ${profile.interests}` : null,
    profile?.desiredCareerTags?.length ? `Metiers vises: ${profile.desiredCareerTags.join(", ")}` : null,
    profile?.desiredCareers ? `Projet libre: ${profile.desiredCareers}` : null,
  ]
    .filter((value): value is string => Boolean(value))
    .join("\n");

  const formationSummary = formation
    ? [
        formation.title ? `Formation: ${formation.title}` : null,
        formation.institution ? `Etablissement: ${formation.institution}` : null,
        formation.city ? `Ville: ${formation.city}` : null,
        formation.region ? `Region: ${formation.region}` : null,
        formation.domain ? `Domaine: ${formation.domain}` : null,
        formation.level ? `Niveau: ${formation.level}` : null,
        formation.summary ? `Resume: ${formation.summary}` : null,
      ]
        .filter((value): value is string => Boolean(value))
        .join("\n")
    : "Aucune formation specifique selectionnee.";

  return [
    "Tu es un conseiller d'orientation francophone integre dans une application de recherche de formations.",
    "Reponds en francais, de facon concrete, courte et personnalisee.",
    "Priorise les recommandations utiles pour un eleve ou un etudiant: adequation profil/formation, pre-requis, niveau d'etudes, points de vigilance et prochaines etapes.",
    "N'invente pas des informations precises non fournies. Si une information manque, dis-le clairement.",
    "Quand l'utilisateur parle d'une formation visible dans l'application, utilise d'abord le contexte ci-dessous.",
    "",
    "Contexte profil:",
    profileSummary || "Profil non renseigne.",
    "",
    "Contexte formation:",
    formationSummary,
  ].join("\n");
}
