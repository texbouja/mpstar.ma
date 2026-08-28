import type { ExamPaperListData } from '$lib/types';
import { api } from '$lib/server/api';
import { error } from '@sveltejs/kit';

/**
 * Inventory page. Filters live in the query string so a filtered view is a real,
 * shareable URL — teachers hand these links to a class.
 */
export const load = async ({ url }) => {
  const query: Record<string, string> = {};

  for (const key of ['matiere', 'filiere', 'concours', 'annee', 'q', 'sort', 'page'] as const) {
    const value = url.searchParams.get(key);
    if (value) query[key] = value;
  }

  const response = await api['org-site'].sujets.$get({ query });

  if (!response.ok) {
    error(response.status, 'Impossible de charger les sujets');
  }

  const payload = await response.json();

  if (!payload.success) {
    error(500, 'Impossible de charger les sujets');
  }

  return {
    library: payload.data as ExamPaperListData,
    active: query
  };
};
