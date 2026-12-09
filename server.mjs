import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';

const host = '127.0.0.1';
const port = 3170;
const paperclip = 'http://127.0.0.1:3100';
const assets = new Map([
  ['/', ['index.html', 'text/html; charset=utf-8']],
  ['/desk.css', ['desk.css', 'text/css; charset=utf-8']],
  ['/desk.js', ['desk.js', 'text/javascript; charset=utf-8']],
]);

class PaperclipError extends Error {
  constructor(message, status) {
    super(message);
    this.status = status;
  }
}

async function getPaperclip(path) {
  const headers = { Accept: 'application/json' };
  if (process.env.PAPERCLIP_TOKEN) headers.Authorization = 'Bearer ' + process.env.PAPERCLIP_TOKEN;
  const response = await fetch(paperclip + path, {
    headers, signal: AbortSignal.timeout(5000), redirect: 'error',
  });
  if ([401, 403].includes(response.status)) {
    throw new PaperclipError('Paperclip declined access. Open Paperclip to check its local setup or configure an authorized token.', 403);
  }
  if (!response.ok) throw new Error('Paperclip request failed');
  const records = await response.json();
  if (!Array.isArray(records)) throw new Error('Unexpected Paperclip response');
  return records;
}

const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

function companySummary({ id, name }) {
  return { id, name };
}

function agentSummary({ id, name, title, role, status }) {
  return { id, name, title: title || role, status };
}

function issueSummary({ id, identifier, title, priority, status, assigneeAgentId, updatedAt }) {
  return { id, identifier, title, priority, status, assigneeAgentId, updatedAt };
}

function json(response, status, body) {
  response.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  response.end(JSON.stringify(body));
}

const server = createServer(async (request, response) => {
  response.setHeader('Cache-Control', 'no-store');
  response.setHeader('X-Content-Type-Options', 'nosniff');
  response.setHeader('Content-Security-Policy', "default-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'");
  if (request.headers.host !== host + ':' + port) return json(response, 400, { error: 'Use the local address printed by npm start.' });
  if (request.method !== 'GET') return json(response, 405, { error: 'Mission Desk is read-only.' });
  const url = new URL(request.url, 'http://' + host);
  if (assets.has(url.pathname)) {
    const [filename, type] = assets.get(url.pathname);
    try {
      const content = await readFile(new URL('./web/' + filename, import.meta.url));
      response.writeHead(200, { 'Content-Type': type });
      return response.end(content);
    } catch {
      return json(response, 500, { error: 'A dashboard file is missing.' });
    }
  }

  if (url.pathname !== '/api/board') return json(response, 404, { error: 'Page not found.' });
  const requested = url.searchParams.get('company');
  if (requested && !uuid.test(requested)) return json(response, 400, { error: 'Invalid company.' });

  try {
    const companies = (await getPaperclip('/api/companies')).map(companySummary);
    const company = requested ? companies.find(({ id }) => id === requested) : companies[0];
    if (requested && !company) return json(response, 404, { error: 'This company is unavailable. Choose another company.' });
    if (!company) return json(response, 200, { companies, agents: [], issues: [], checkedAt: new Date() });
    if (!uuid.test(company.id)) throw new Error('Unexpected company identifier');
    const base = '/api/companies/' + company.id;
    const [agents, issues] = await Promise.all([
      getPaperclip(base + '/agents'), getPaperclip(base + '/issues'),
    ]);
    json(response, 200, {
      companies, company, agents: agents.map(agentSummary), issues: issues.map(issueSummary), checkedAt: new Date(),
    });
  } catch (error) {
    const message = error instanceof PaperclipError ? error.message : 'Paperclip could not be reached on port 3100. Start it and select Refresh.';
    json(response, error instanceof PaperclipError ? error.status : 503, { error: message });
  }
});

server.on('error', (error) => {
  console.error(error.code === 'EADDRINUSE' ? 'Port 3170 is already in use.' : error.message);
  process.exitCode = 1;
});
server.listen(port, host, () => console.log('Mission Desk is ready at http://' + host + ':' + port));
