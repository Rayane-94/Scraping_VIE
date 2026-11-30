import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readNuxtConfig } from '../src/vie.ts';

// extrait réduit de la config Nuxt injectée dans la page d'accueil du site
const html =
  '{FIREBASE_API_KEY:"AIzaSyFAUX",OFFRE_API_ENDPOINT:"https:\\u002F\\u002Fapi-mon-vie-via.businessfrance.fr\\u002Fapi\\u002FOffers",API_KEY:"l+Kw\\u002FNQ2=="}';

describe('readNuxtConfig', () => {
  it('lit l’adresse de l’API et décode les \\u002F', () => {
    assert.equal(readNuxtConfig(html, 'OFFRE_API_ENDPOINT'), 'https://api-mon-vie-via.businessfrance.fr/api/Offers');
  });

  it('lit API_KEY sans la confondre avec une clé dont le nom se termine pareil', () => {
    assert.equal(readNuxtConfig(html, 'API_KEY'), 'l+Kw/NQ2==');
  });

  it('renvoie undefined si la clé est absente', () => {
    assert.equal(readNuxtConfig(html, 'INCONNUE'), undefined);
  });
});
