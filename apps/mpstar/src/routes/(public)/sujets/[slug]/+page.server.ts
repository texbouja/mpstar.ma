import type { ExamPaperDetail } from '$lib/types';
import { api } from '$lib/server/api';
import { error } from '@sveltejs/kit';

export const load = async ({ params }) => {
  const response = await api['org-site'].sujets[':slug'].$get({ param: { slug: params.slug } });

  if (response.status === 404) {
    error(404, 'Sujet introuvable');
  }

  if (!response.ok) {
    error(response.status, 'Impossible de charger le sujet');
  }

  const payload = await response.json();

  if (!payload.success) {
    error(500, 'Impossible de charger le sujet');
  }

  return { paper: payload.data as ExamPaperDetail };
};
