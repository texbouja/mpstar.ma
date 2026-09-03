import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { EMBEDDABLE_HOSTS, resolveEmbedRendering } from '@cio/utils/constants';

// A host allowed to be framed but absent from the CSP renders a blank rectangle
// and reports nothing — the same silence as a site refusing to be framed. The
// two lists must therefore be kept in step, and a test is the only thing that
// notices. See prd/espace-de-cours/README.md § Décision 5.

const CSP_DOMAINS = readFileSync(
  join(__dirname, '..', '..', '..', 'dashboard', 'src', 'lib', 'utils', 'csp-domains.js'),
  'utf8'
);

describe("l'embarquement dégrade en lien plutôt qu'en cadre vide", () => {
  it('un hôte connu passe en cadre', () => {
    expect(resolveEmbedRendering('https://www.youtube.com/watch?v=abc')?.mode).toBe('frame');
    expect(resolveEmbedRendering('https://www.desmos.com/calculator/xyz')?.mode).toBe('frame');
  });

  it('un hôte inconnu dégrade en lien, jamais en cadre', () => {
    expect(resolveEmbedRendering('https://exemple-quelconque.fr/page')?.mode).toBe('link');
  });

  it('une URL en clair dégrade en lien : un cadre en contenu mixte est un autre blanc', () => {
    expect(resolveEmbedRendering('http://www.youtube.com/watch?v=abc')?.mode).toBe('link');
  });

  it('une URL illisible ne rend rien du tout', () => {
    expect(resolveEmbedRendering('pas une url')).toBeNull();
  });

  it('chaque hôte embarquable figure dans le frame-src de la CSP', () => {
    const manquants = EMBEDDABLE_HOSTS.filter(
      (host) => host !== 'youtu.be' && !CSP_DOMAINS.includes(`https://${host}`)
    );

    expect(manquants, 'ajoutez ces hôtes à frameSrc dans csp-domains.js, sinon le cadre reste blanc').toEqual([]);
  });
});
