/**
 * A paper is a document: no interactivity, so no client bundle and no hydration
 * payload. Without this the rendered HTML ships twice — once as markup, once
 * serialized for hydration — which on a maths-heavy paper means duplicating
 * every inline SVG.
 */
export const csr = false;
