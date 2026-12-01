import type { Page } from '@shared/application/page';

/** Unified list envelope returned by the API. */
export interface PagedResponse<T> {
  items: T[];
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
}

/**
 * Maps the API list envelope to the application paging model.
 * @param response - The envelope.
 * @param mapItem - Maps one resource.
 */
export function toPage<R, T>(
  response: PagedResponse<R>,
  mapItem: (resource: R) => T,
): Page<T> {
  return {
    items: response.items.map(mapItem),
    page: response.page,
    pageSize: response.pageSize,
    hasMore: response.page < response.totalPages,
    totalCount: response.totalItems,
    totalPages: response.totalPages,
  };
}
