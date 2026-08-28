import type { InferResponseType } from '@cio/api/rpc-types';

import type { api } from '$lib/server/api';

/**
 * Response shapes inferred from the API, per the repo rule: never hand-write a
 * type the RPC client can derive, and never import from `@cio/db/queries`.
 */
type ListRequest = (typeof api)['org-site']['sujets']['$get'];
type DetailRequest = (typeof api)['org-site']['sujets'][':slug']['$get'];

export type ExamPaperListSuccess = Extract<InferResponseType<ListRequest>, { success: true }>;
export type ExamPaperListData = ExamPaperListSuccess['data'];
export type ExamPaperListItem = ExamPaperListData['items'][number];
export type ExamPaperFacets = ExamPaperListData['facets'];

export type ExamPaperDetailSuccess = Extract<InferResponseType<DetailRequest>, { success: true }>;
export type ExamPaperDetail = ExamPaperDetailSuccess['data'];
export type ExamPaperResource = ExamPaperDetail['resources'][number];
