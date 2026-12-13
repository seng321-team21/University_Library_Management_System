import { CatalogSearchError, searchCatalog } from '../catalog/catalogSearchService.js';
import { sendJson, sendProblem } from './problem.js';

function parseAvailableOnly(raw) {
  if (raw === null || raw === undefined) return false;
  if (raw === 'true') return true;
  if (raw === 'false') return false;
  throw new CatalogSearchError('INVALID_SEARCH_QUERY', "Query parameter 'availableOnly' must be 'true' or 'false'.");
}

/**
 * HTTP handler for US-05 catalog search:
 *  - GET /api/v1/books?query=...&category=...&availableOnly=true|false
 */
export function createCatalogSearchHandler({ repository } = {}) {
  if (!repository) return undefined;

  return async (req, res, pathname, searchParams) => {
    if (!/^\/api\/v1\/books\/?$/.test(pathname)) return false;

    if (req.method !== 'GET') {
      res.setHeader('Allow', 'GET');
      sendProblem(res, 405, 'Method Not Allowed', 'METHOD_NOT_ALLOWED', `${req.method} is not supported on this resource.`);
      return true;
    }

    try {
      const query = searchParams.get('query') ?? undefined;
      const category = searchParams.get('category') ?? undefined;
      const availableOnly = parseAvailableOnly(searchParams.get('availableOnly'));
      const results = searchCatalog({ query, category, availableOnly }, { repository });
      sendJson(res, 200, results);
      return true;
    } catch (error) {
      if (error instanceof CatalogSearchError) {
        sendProblem(res, 400, 'Bad Request', error.code, error.message);
      } else {
        console.error(error);
        sendProblem(res, 500, 'Internal Server Error', 'INTERNAL_ERROR', 'Unexpected internal system error.');
      }
      return true;
    }
  };
}
