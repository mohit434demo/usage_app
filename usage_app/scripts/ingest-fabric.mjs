// Ingest the REAL Power BI / Fabric tenant estate and write it to
// scripts/real-estate.json in the same shape the app's SQL seed expects.
//
// Auth: reads a Power BI bearer token from the PBI_TOKEN env var
//   (az account get-access-token --resource https://analysis.windows.net/powerbi/api).
//
// Sources:
//   - admin/groups (+$expand)            → workspaces, reports, dashboards, datasets, owners
//   - admin/workspaces/getInfo (Scanner) → dataset tables → columns & measures, datasources
//   - admin/activityevents               → real views / last-accessed / trend
//
// Notes on mapping to the app's fixed dimensions:
//   - `department` is not a Power BI concept; it is derived by keyword-matching the
//     report/workspace/dataset name into the app's 7 buckets (default Operations).
//   - `domain` carries the real dataset name.
//   - Power BI retains ~30 days of audit history, so 60/90-day windows reflect what is
//     retained; reports with no recent views show 0 and last-accessed = last modified.

import { writeFileSync } from 'node:fs';

const BASE = 'https://api.powerbi.com/v1.0/myorg';
const TOKEN = process.env.PBI_TOKEN;
if (!TOKEN) {
  console.error('PBI_TOKEN env var is required.');
  process.exit(1);
}
const H = { Authorization: `Bearer ${TOKEN}`, 'Content-Type': 'application/json' };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function api(path, init) {
  const url = path.startsWith('http') ? path : `${BASE}${path}`;
  const res = await fetch(url, { headers: H, ...init });
  if (!res.ok) throw new Error(`${res.status} ${res.statusText} for ${url}: ${await res.text()}`);
  return res.json();
}

// ---- dimension mapping helpers ------------------------------------------
const DEPARTMENTS = [
  ['Finance', /financ|revenue|\bgl\b|account|budget|expens|invoic|payable|ledger|tax/i],
  ['Sales', /sales|pipeline|\bcrm\b|opportunit|booking|quota|deal|forecast/i],
  ['Marketing', /market|campaign|web ?analytic|seo|demand|\blead|brand|social/i],
  ['HR', /\bhr\b|human resource|people|headcount|attrition|workforce|recruit|payroll/i],
  ['Supply Chain', /supply|inventory|logistic|warehouse|procure|shipment|vendor/i],
  ['Executive', /\bexec|scorecard|board|c-suite|leadership|company overview/i],
];
function deptFor(...texts) {
  const s = texts.filter(Boolean).join(' ');
  for (const [name, re] of DEPARTMENTS) if (re.test(s)) return name;
  return 'Operations';
}

const CONN_TYPES = new Set([
  'Azure SQL Database', 'SQL Server', 'Azure Synapse', 'Dataverse', 'Snowflake',
  'OData', 'Web/REST', 'Azure Data Explorer', 'Oracle', 'OneLake', 'SharePoint', 'PostgreSQL',
]);
function connType(dsType, details) {
  const t = (dsType || '').toLowerCase();
  const server = ((details && (details.server || details.url || details.path)) || '').toLowerCase();
  if (t.includes('sql')) return server.includes('database.windows.net') || server.includes('fabric') ? 'Azure SQL Database' : 'SQL Server';
  if (t.includes('analysisservices')) return 'Azure Synapse';
  if (t.includes('dataverse') || t.includes('commondataservice')) return 'Dataverse';
  if (t.includes('snowflake')) return 'Snowflake';
  if (t.includes('odata')) return 'OData';
  if (t.includes('kusto') || t.includes('dataexplorer')) return 'Azure Data Explorer';
  if (t.includes('oracle')) return 'Oracle';
  if (t.includes('onelake') || t.includes('lakehouse') || t.includes('lake')) return 'OneLake';
  if (t.includes('sharepoint')) return 'SharePoint';
  if (t.includes('postgre')) return 'PostgreSQL';
  return 'Web/REST';
}

const owner = (v) => (v && String(v).includes('@') ? String(v) : (v ? `${v}` : 'unknown@tenant'));
const isoDate = (v) => {
  const d = v ? new Date(v) : null;
  return d && !Number.isNaN(d.getTime()) ? d.toISOString().slice(0, 10) : new Date().toISOString().slice(0, 10);
};

// ---- 1. inventory via admin/groups $expand ------------------------------
async function fetchWorkspaces() {
  const all = [];
  const top = 100;
  for (let skip = 0; ; skip += top) {
    const page = await api(
      `/admin/groups?$top=${top}&$skip=${skip}&$expand=reports,dashboards,datasets,users`
    );
    all.push(...(page.value || []));
    if (!page.value || page.value.length < top) break;
  }
  return all.filter((w) => (w.state ? w.state === 'Active' : true));
}

// ---- 2. Scanner API for dataset schema (columns/measures) + datasources --
async function scan(workspaceIds) {
  const result = { workspaces: [], datasourceInstances: [] };
  for (let i = 0; i < workspaceIds.length; i += 100) {
    const batch = workspaceIds.slice(i, i + 100);
    const started = await api(
      '/admin/workspaces/getInfo?lineage=true&datasourceDetails=true&datasetSchema=true&datasetExpressions=true',
      { method: 'POST', body: JSON.stringify({ workspaces: batch }) }
    );
    const scanId = started.id;
    for (let tries = 0; tries < 60; tries++) {
      const st = await api(`/admin/workspaces/scanStatus/${scanId}`);
      if (st.status === 'Succeeded') break;
      if (st.status === 'Failed') throw new Error('Scan failed');
      await sleep(2000);
    }
    const r = await api(`/admin/workspaces/scanResult/${scanId}`);
    result.workspaces.push(...(r.workspaces || []));
    result.datasourceInstances.push(...(r.datasourceInstances || []));
  }
  return result;
}

// ---- 3. usage via activity events ---------------------------------------
async function fetchActivity(days) {
  const events = [];
  for (let back = 1; back <= days; back++) {
    const day = new Date(Date.now() - back * 86_400_000).toISOString().slice(0, 10);
    let url = `/admin/activityevents?startDateTime='${day}T00:00:00.000Z'&endDateTime='${day}T23:59:59.999Z'`;
    try {
      for (;;) {
        const page = await api(url);
        for (const e of page.activityEventEntities || []) {
          if (e.Activity === 'ViewReport' || e.Activity === 'ViewDashboard') {
            events.push({ id: e.ReportId || e.DashboardId, time: e.CreationTime, user: e.UserId });
          }
        }
        if (page.continuationToken) {
          url = `/admin/activityevents?continuationToken='${encodeURIComponent(page.continuationToken)}'`;
        } else break;
      }
    } catch {
      // Past the audit-retention window (Power BI keeps ~28-30 days) — stop here
      // and keep whatever we already collected.
      break;
    }
  }
  return events;
}

// ---- main ---------------------------------------------------------------
const DAY = 86_400_000;
const now = Date.now();

console.log('Fetching workspace inventory…');
const workspaces = await fetchWorkspaces();
const wsIds = workspaces.map((w) => w.id);
console.log(`  ${workspaces.length} workspaces`);

console.log('Scanning dataset schemas (columns/measures)…');
let scanData = { workspaces: [], datasourceInstances: [] };
try {
  scanData = await scan(wsIds);
} catch (e) {
  console.warn('  scan unavailable, continuing without columns/measures:', e.message);
}

// dataset schema lookup: datasetId → { columns[], measures[], name }
const dsSchema = new Map();
for (const w of scanData.workspaces) {
  for (const d of w.datasets || []) {
    const columns = new Set();
    const measures = new Set();
    for (const t of d.tables || []) {
      for (const c of t.columns || []) if (c.name && !c.name.startsWith('RowNumber')) columns.add(c.name);
      for (const m of t.measures || []) if (m.name) measures.add(m.name);
    }
    dsSchema.set((d.id || '').toLowerCase(), {
      name: d.name,
      columns: [...columns].slice(0, 40),
      measures: [...measures].slice(0, 30),
      configuredBy: (d.configuredBy && d.configuredBy[0]) || d.configuredBy,
    });
  }
}

console.log('Fetching usage (activity events, last 30 days)…');
let activity = [];
try {
  activity = await fetchActivity(30);
} catch (e) {
  console.warn('  activity unavailable:', e.message);
}
// aggregate per artifact id
const usage = new Map();
for (const ev of activity) {
  if (!ev.id) continue;
  const key = ev.id.toLowerCase();
  const u = usage.get(key) || { times: [], users: new Set() };
  u.times.push(new Date(ev.time).getTime());
  if (ev.user) u.users.add(ev.user);
  usage.set(key, u);
}
function usageFor(id, fallbackModified) {
  const u = usage.get((id || '').toLowerCase());
  const inWin = (d) => (u ? u.times.filter((t) => t >= now - d * DAY).length : 0);
  const views90 = inWin(90), views60 = inWin(60), views30 = inWin(30);
  const last = u && u.times.length ? new Date(Math.max(...u.times)) : (fallbackModified ? new Date(fallbackModified) : null);
  // 12 weekly buckets (most recent last)
  const trend = [];
  for (let w = 11; w >= 0; w--) {
    const start = now - (w + 1) * 7 * DAY, end = now - w * 7 * DAY;
    const v = u ? u.times.filter((t) => t >= start && t < end).length : 0;
    trend.push({ date: new Date(end).toISOString().slice(0, 10), views: v });
  }
  const days = u ? new Set(u.times.map((t) => new Date(t).toISOString().slice(0, 10))).size : 0;
  return {
    views30, views60, views90,
    totalViews: u ? u.times.length : 0,
    accessFrequency: Math.min(90, days),
    lastAccessed: last ? last.toISOString().slice(0, 10) : isoDate(fallbackModified),
    trend,
  };
}

// ---- build reports ------------------------------------------------------
const reports = [];
for (const w of workspaces) {
  const wsName = w.name || 'Workspace';
  const datasetsById = new Map((w.datasets || []).map((d) => [(d.id || '').toLowerCase(), d]));
  for (const r of w.reports || []) {
    const ds = datasetsById.get((r.datasetId || '').toLowerCase());
    const schema = dsSchema.get((r.datasetId || '').toLowerCase());
    const datasetName = (ds && ds.name) || (schema && schema.name) || 'Unknown dataset';
    const ownerEmail = owner(r.createdBy || r.modifiedBy || (ds && ds.configuredBy) || (schema && schema.configuredBy));
    const u = usageFor(r.id, r.modifiedDateTime);
    reports.push({
      name: r.name,
      workspace: wsName,
      type: 'Report',
      department: deptFor(r.name, wsName, datasetName),
      domain: datasetName,
      owner: ownerEmail.split('@')[0],
      ownerEmail,
      dataset: datasetName,
      tags: [w.type === 'PersonalGroup' ? 'personal' : 'workspace'],
      columns: (schema && schema.columns) || [],
      measures: (schema && schema.measures) || [],
      createdDate: isoDate(r.createdDateTime),
      lastAccessed: u.lastAccessed,
      views30: u.views30, views60: u.views60, views90: u.views90,
      totalViews: u.totalViews, accessFrequency: u.accessFrequency, trend: u.trend,
    });
  }
  for (const d of w.dashboards || []) {
    const u = usageFor(d.id, d.modifiedDateTime);
    const name = d.displayName || d.name || 'Dashboard';
    reports.push({
      name, workspace: wsName, type: 'Dashboard',
      department: deptFor(name, wsName), domain: wsName,
      owner: 'unknown', ownerEmail: 'unknown@tenant',
      dataset: '(dashboard)', tags: ['dashboard'],
      columns: [], measures: [],
      createdDate: isoDate(d.createdDateTime), lastAccessed: u.lastAccessed,
      views30: u.views30, views60: u.views60, views90: u.views90,
      totalViews: u.totalViews, accessFrequency: u.accessFrequency, trend: u.trend,
    });
  }
}

// ---- build connections from datasource instances ------------------------
// Map datasourceInstanceId → dataset names that use it.
const dsUsage = new Map(); // datasourceInstanceId → Set(datasetName)
for (const w of scanData.workspaces) {
  for (const d of w.datasets || []) {
    for (const use of d.datasourceUsages || []) {
      const id = use.datasourceInstanceId;
      if (!id) continue;
      const set = dsUsage.get(id) || new Set();
      if (d.name) set.add(d.name);
      dsUsage.set(id, set);
    }
  }
}
const connections = [];
for (const inst of scanData.datasourceInstances || []) {
  const det = inst.connectionDetails || {};
  const name = det.server || det.url || det.path || det.database || inst.datasourceType || 'Data source';
  connections.push({
    name: String(name).slice(0, 200),
    type: connType(inst.datasourceType, det),
    gateway: inst.gatewayId ? 'On-prem Gateway' : 'Cloud',
    credential: 'OAuth2',
    createdBy: 'tenant',
    createdDate: new Date().toISOString().slice(0, 10),
    datasets: [...(dsUsage.get(inst.datasourceInstanceId) || [])],
  });
}

writeFileSync('scripts/real-estate.json', JSON.stringify({ reports, connections }));
console.log(`\nDone: ${reports.length} reports/dashboards, ${connections.length} connections → scripts/real-estate.json`);
