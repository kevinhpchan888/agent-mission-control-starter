const byId = (id) => document.getElementById(id);
const demo = {
  company: { name: 'Studio North' },
  agents: [
    { id: 'planning', name: 'Scout', title: 'Research & planning', status: 'running' },
    { id: 'production', name: 'Frame', title: 'Creative production', status: 'idle' },
    { id: 'engineering', name: 'Patch', title: 'Engineering', status: 'running' },
  ],
  issues: [
    { identifier: 'SN-07', title: 'Choose the launch page direction', status: 'in_review', assigneeAgentId: 'production' },
    { identifier: 'SN-11', title: 'Confirm access to the sample asset folder', status: 'blocked', assigneeAgentId: 'planning' },
    { identifier: 'SN-12', title: 'Draft the competitor comparison', status: 'in_progress', assigneeAgentId: 'planning' },
    { identifier: 'SN-14', title: 'Check the signup flow at mobile sizes', status: 'in_progress', assigneeAgentId: 'engineering' },
    { identifier: 'SN-15', title: 'Assemble the demo storyboard', status: 'todo', assigneeAgentId: 'production' },
    { identifier: 'SN-16', title: 'Outline the first weekly report', status: 'backlog' },
    { identifier: 'SN-04', title: 'Define demo scope', status: 'done', assigneeAgentId: 'planning' },
  ],
};
const lanes = [
  { id: 'attention', title: 'Needs attention', statuses: ['blocked', 'in_review'], empty: 'No tasks need attention.' },
  { id: 'motion', title: 'In motion', statuses: ['in_progress'], empty: 'No tasks are in progress.' },
  { id: 'next', title: 'Up next', statuses: ['todo', 'backlog'], empty: 'No tasks are queued.' },
];
const closed = ['done', 'cancelled', 'canceled'];
const labels = {
  blocked: 'Blocked', in_review: 'In review', in_progress: 'In progress', todo: 'Ready',
  backlog: 'Backlog', done: 'Done', cancelled: 'Cancelled', canceled: 'Cancelled',
  running: 'Running', active: 'Active', idle: 'Idle', paused: 'Paused',
  pending_approval: 'Pending approval', error: 'Error', terminated: 'Terminated',
};
const rank = { critical: 0, high: 1, medium: 2, low: 3 };

let board = demo;
let connected = false;
let lastGood;
let requestNumber = 0;

function node(tag, text, className) {
  const result = document.createElement(tag);
  if (text) result.textContent = text;
  if (className) result.className = className;
  return result;
}

function labelFor(status) {
  return labels[status] || String(status || 'Unknown').replaceAll('_', ' ');
}

function taskItem(issue, owner) {
  const item = node('li', '', 'task');
  const title = node('div', '', 'task-title');
  if (issue.identifier) title.append(node('span', issue.identifier, 'task-id'));
  title.append(document.createTextNode(issue.title || 'Untitled task'));
  const meta = node('div', '', 'task-info');
  meta.append(node('span', owner || 'Unassigned'), node('strong', labelFor(issue.status)));
  item.append(title, meta);
  return item;
}

function render() {
  const names = new Map(board.agents.map(({ id, name }) => [id, name]));
  const query = byId('filter').value.trim().toLowerCase();
  const visible = board.issues.filter((issue) =>
    [issue.title, issue.identifier, names.get(issue.assigneeAgentId)].join(' ').toLowerCase().includes(query));
  visible.sort((left, right) =>
    (rank[left.priority] ?? 4) - (rank[right.priority] ?? 4) ||
    (Date.parse(right.updatedAt) || 0) - (Date.parse(left.updatedAt) || 0));
  byId('workspace').textContent = board.company?.name || 'Your workspace';
  const attentionCount = board.issues.filter(({ status }) => lanes[0].statuses.includes(status)).length;
  byId('attention-count').textContent = connected && !lastGood ? '—' : attentionCount;
  byId('work-summary').textContent = query
    ? visible.length + ' matching tasks'
    : board.issues.filter(({ status }) => !closed.includes(status)).length + ' open tasks';

  function makeLane({ id, title, statuses, empty }) {
    const items = visible.filter(({ status }) => statuses.includes(status));
    const card = node('article', '', 'lane');
    card.id = id;
    card.dataset.kind = id;
    const heading = node('h3', title);
    heading.append(node('span', String(items.length)));
    const list = node('ul');
    list.append(...items.map((issue) => taskItem(issue, names.get(issue.assigneeAgentId))));
    card.append(heading, items.length ? list : node('p', query ? 'No matching tasks.' : empty, 'empty'));
    return card;
  }

  const unsupported = [...new Set(visible.map(({ status }) => status))]
    .filter((status) => !closed.includes(status) && !lanes.some(({ statuses }) => statuses.includes(status)));
  const shown = lanes.map(makeLane);
  if (unsupported.length) shown.push(makeLane({ id: 'other', title: 'Other work', statuses: unsupported }));
  byId('lanes').replaceChildren(...shown);

  const completed = visible.filter(({ status }) => closed.includes(status));
  byId('completed').hidden = !completed.length;
  byId('completed-label').textContent = 'Closed work (' + completed.length + ')';
  byId('closed').replaceChildren(...completed.map((issue) => taskItem(issue, names.get(issue.assigneeAgentId))));

  const agents = board.agents.map((agent) => {
    const assigned = board.issues.filter((issue) =>
      issue.assigneeAgentId === agent.id && !closed.includes(issue.status));
    const current = assigned.find(({ status }) => status === 'in_progress');
    const status = node('p', labelFor(agent.status), 'agent-status');
    status.dataset.status = agent.status;
    const card = node('article', '', 'agent');
    const assignment = current?.title || (assigned.length ? assigned.length + ' open assignments' : 'No open assignments');
    card.append(node('h3', agent.name), node('p', agent.title, 'agent-role'), status, node('p', assignment, 'agent-work'));
    return card;
  });
  byId('agent-cards').replaceChildren(...(agents.length ? agents : [node('p', 'No agents are available.', 'empty')]));
}

async function refresh(companyId) {
  if (!connected) return;
  const request = ++requestNumber;
  byId('refresh').disabled = true;
  try {
    const url = new URL('/api/board', location.origin);
    if (companyId) url.searchParams.set('company', companyId);
    const response = await fetch(url);
    const data = await response.json();
    if (request !== requestNumber) return;
    if (!response.ok) throw new Error(data.error);
    board = data;
    lastGood = data;
    byId('source').textContent = 'Paperclip workspace';
    byId('companies').replaceChildren(...data.companies.map(({ id, name }) => new Option(name, id)));
    if (data.company) byId('companies').value = data.company.id;
    byId('company-field').hidden = data.companies.length < 2;
    byId('connection').textContent = data.company
      ? 'Checked ' + new Date(data.checkedAt).toLocaleTimeString() + ' · Refreshes every 30 seconds'
      : 'Paperclip is connected. Create a company there to see work here.';
    render();
  } catch (error) {
    if (request !== requestNumber) return;
    const timestamp = lastGood ? ' Showing the last successful read at ' + new Date(lastGood.checkedAt).toLocaleTimeString() + '.' : '';
    byId('source').textContent = lastGood ? 'Paperclip · Last saved view' : 'Paperclip disconnected';
    byId('connection').textContent = error.message + timestamp;
    if (lastGood?.company) byId('companies').value = lastGood.company.id;
    render();
  } finally {
    if (request === requestNumber) byId('refresh').disabled = false;
  }
}

byId('filter').addEventListener('input', render);
byId('refresh').addEventListener('click', () => refresh(byId('companies').value));
byId('companies').addEventListener('change', () => refresh(byId('companies').value));
byId('toggle-source').addEventListener('click', () => {
  connected = !connected;
  requestNumber++;
  lastGood = undefined;
  byId('filter').value = '';
  byId('refresh').hidden = !connected;
  byId('company-field').hidden = true;
  byId('toggle-source').textContent = connected ? 'Show demo' : 'Connect Paperclip';
  if (connected) {
    board = { agents: [], issues: [] };
    byId('source').textContent = 'Checking Paperclip';
    byId('connection').textContent = 'Connecting to local Paperclip…';
    render();
    refresh();
  } else {
    showDemo();
  }
});
document.querySelector('a[href="#setup"]').addEventListener('click', () => { byId('setup').open = true; });

function showDemo() {
  board = demo;
  byId('source').textContent = 'Demo workspace';
  byId('connection').textContent = 'Example tasks and agents. Connect Paperclip to see your own work.';
  render();
}

showDemo();
setInterval(() => {
  if (connected && !document.hidden && !byId('refresh').disabled) refresh(byId('companies').value);
}, 30_000);
