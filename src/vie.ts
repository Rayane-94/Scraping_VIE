// Source des offres : l'API utilisée par le site mon-vie-via.businessfrance.fr
import { fetchRetry } from './http.ts';
import type { SearchResponse, VieOffer } from './types.ts';

export const SITE = 'https://mon-vie-via.businessfrance.fr';
// utilisé seulement si la config du site ne donne pas d'adresse (l'API a déjà déménagé une fois, en nov. 2026)
const DEFAULT_OFFERS_ENDPOINT = 'https://api-mon-vie-via.businessfrance.fr/api/Offers';
const PAGE_SIZE = 100; // l'API refuse au-delà
const MAX_PAGES = 50;

export const offerUrl = (o: VieOffer): string => `${SITE}/offres/${encodeURIComponent(o.id)}`;

interface ApiConfig {
  apiKey: string;
  offersEndpoint: string;
}

// lit une valeur de la config Nuxt injectée dans la page (ex. API_KEY:"...") et décode les \u échappés (ex. /)
export function readNuxtConfig(html: string, key: string): string | undefined {
  const m = html.match(new RegExp(`[,{]${key}:"([^"]+)"`));
  return m ? (JSON.parse(`"${m[1]}"`) as string) : undefined;
}

// La clé X-API-KEY et l'adresse de l'API sont publiques (config Nuxt du site) mais peuvent changer :
// on les relit à chaque exécution. La clé peut aussi être fournie (VIE_API_KEY).
async function getApiConfig(apiKeyOverride?: string): Promise<ApiConfig> {
  const html = await (await fetchRetry(SITE + '/')).text();
  const apiKey = apiKeyOverride ?? readNuxtConfig(html, 'API_KEY');
  if (!apiKey) throw new Error('API_KEY introuvable dans la page du site (structure changée ?)');
  const offersEndpoint = readNuxtConfig(html, 'OFFRE_API_ENDPOINT') ?? DEFAULT_OFFERS_ENDPOINT;
  return { apiKey, offersEndpoint };
}

export async function fetchAllOffers(apiKeyOverride?: string): Promise<VieOffer[]> {
  const { apiKey, offersEndpoint } = await getApiConfig(apiKeyOverride);
  const offers: VieOffer[] = [];
  let total = Infinity;
  for (let page = 0; page < MAX_PAGES && offers.length < total; page++) {
    const res = await fetchRetry(`${offersEndpoint}/search`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-API-KEY': apiKey },
      body: JSON.stringify({ skip: page * PAGE_SIZE, limit: PAGE_SIZE, sort: 0 }),
    });
    const data = (await res.json()) as SearchResponse;
    const batch = data.result ?? data.results;
    if (!Array.isArray(batch)) throw new Error('Réponse API inattendue : pas de tableau "result"');
    // sans "count" exploitable, on s'arrête sur la première page incomplète
    const count = Number(data.count);
    total = Number.isFinite(count) && count > 0 ? count : Infinity;
    offers.push(...batch);
    if (batch.length < PAGE_SIZE) break;
  }
  if (offers.length === 0) throw new Error('0 offre renvoyée par l’API : on ne touche à rien');
  if (Number.isFinite(total) && offers.length < total) throw new Error(`Pagination incomplète : ${offers.length}/${total}`);
  // une offre publiée pendant la pagination décale les pages : dédoublonnage par id
  return [...new Map(offers.map((o) => [String(o.id), o])).values()];
}
