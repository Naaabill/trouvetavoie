interface Env {
  ASSETS: {
    fetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response>;
  };
  ONISEP_EMAIL: string;
  ONISEP_PASSWORD: string;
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

let onisepTokenCache: OnisepTokenCache | null = null;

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
