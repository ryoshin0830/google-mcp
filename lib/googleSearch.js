const { config } = require('./env');

const SEARCH_API_URL = 'https://customsearch.googleapis.com/customsearch/v1';
const FETCH_TIMEOUT_MS = 30000;
const MAX_ERROR_LENGTH = 2048;

async function search({ q, num, start, lr, dateRestrict, safe, searchType, fileType, exactTerms, excludeTerms, gl, siteSearch, siteSearchFilter, sort }) {
  if (!config.google.customSearchKey || !config.google.customSearchEngineId) {
    throw new Error('GOOGLE_CUSTOM_SEARCH_KEY and GOOGLE_CUSTOM_SEARCH_ENGINE_ID must be set');
  }

  const params = new URLSearchParams({
    key: config.google.customSearchKey,
    cx: config.google.customSearchEngineId,
    q
  });

  if (num !== undefined) params.set('num', String(num));
  if (start !== undefined) params.set('start', String(start));
  if (lr) params.set('lr', lr);
  if (dateRestrict) params.set('dateRestrict', dateRestrict);
  if (safe) params.set('safe', safe);
  if (searchType) params.set('searchType', searchType);
  if (fileType) params.set('fileType', fileType);
  if (exactTerms) params.set('exactTerms', exactTerms);
  if (excludeTerms) params.set('excludeTerms', excludeTerms);
  if (gl) params.set('gl', gl);
  if (siteSearch) params.set('siteSearch', siteSearch);
  if (siteSearchFilter) params.set('siteSearchFilter', siteSearchFilter);
  if (sort) params.set('sort', sort);

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

  let response;
  try {
    response = await fetch(`${SEARCH_API_URL}?${params}`, { signal: controller.signal });
  } finally {
    clearTimeout(timeout);
  }

  if (!response.ok) {
    let errorBody = await response.text();
    if (errorBody.length > MAX_ERROR_LENGTH) {
      errorBody = errorBody.slice(0, MAX_ERROR_LENGTH) + '...(truncated)';
    }
    // Redact API key from error messages
    errorBody = errorBody.replace(/key=[^&\s]+/g, 'key=REDACTED');
    throw new Error(`Custom Search API error (${response.status}): ${errorBody}`);
  }
  const data = await response.json();

  return {
    searchInformation: data.searchInformation || {},
    items: (data.items || []).map(item => ({
      title: item.title,
      link: item.link,
      snippet: item.snippet,
      displayLink: item.displayLink,
      formattedUrl: item.formattedUrl
    })),
    queries: data.queries || {}
  };
}

module.exports = { search };
