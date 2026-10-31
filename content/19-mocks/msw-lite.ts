// Мини-MSW: эталонное решение задачи «MSW с нуля», заодно — окружение для задач, где тесты пишет ученик.
export const MSW_LITE = `
const HttpResponse = {
  json: (data, init = {}) =>
    new Response(JSON.stringify(data), { status: 200, ...init, headers: { 'Content-Type': 'application/json', ...init.headers } }),
  text: (body, init = {}) => new Response(body, { status: 200, ...init }),
  error: () => ({ __networkError: true }),
};

const handler = (method) => (path, resolver) => ({ method, path, resolver });
const http = { get: handler('GET'), post: handler('POST'), put: handler('PUT'), delete: handler('DELETE') };

function matchPath(pattern, pathname) {
  const want = pattern.split('/');
  const got = pathname.split('/');
  if (want.length !== got.length) return null;
  const params = {};
  for (let i = 0; i < want.length; i++) {
    if (want[i].startsWith(':')) params[want[i].slice(1)] = decodeURIComponent(got[i]);
    else if (want[i] !== got[i]) return null;
  }
  return params;
}

function setupServer(...initial) {
  let runtime = [];
  let original = null;
  let unhandled = 'error';

  const intercept = async (input, init = {}) => {
    const url = typeof input === 'string' ? input : input.url;
    const method = (init.method ?? 'GET').toUpperCase();
    const pathname = url.replace(/^[a-z]+:\\/\\/[^/]+/i, '').split('?')[0];
    for (const h of [...runtime, ...initial]) {
      if (h.method !== method) continue;
      const params = matchPath(h.path, pathname);
      if (!params) continue;
      const request = { method, url, body: init.body, json: async () => JSON.parse(init.body) };
      const response = await h.resolver({ request, params });
      if (response?.__networkError) throw new TypeError('Failed to fetch');
      return response;
    }
    if (unhandled === 'bypass') return original(input, init);
    throw new Error('[MSW] Unhandled request: ' + method + ' ' + pathname);
  };

  return {
    listen(options = {}) {
      unhandled = options.onUnhandledRequest ?? 'error';
      original = globalThis.fetch;
      globalThis.fetch = intercept;
    },
    use: (...handlers) => void runtime.unshift(...handlers),
    resetHandlers: () => void (runtime = []),
    close() {
      if (original) globalThis.fetch = original;
      original = null;
    },
  };
}
`;
