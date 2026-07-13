import {
  type Department,
  type ItemType,
  type Report,
  type UsagePoint,
  WORKSPACES,
} from './types';

// ---------------------------------------------------------------------------
// Deterministic pseudo-random generator so the estate is stable across reloads.
// ---------------------------------------------------------------------------
function mulberry32(seed: number) {
  let a = seed;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const rand = mulberry32(20260610);

const pick = <T>(arr: T[]): T => arr[Math.floor(rand() * arr.length)];
const between = (min: number, max: number) =>
  Math.floor(rand() * (max - min + 1)) + min;
const subset = <T>(arr: T[], min: number, max: number): T[] => {
  const n = Math.min(arr.length, between(min, max));
  const copy = [...arr];
  const out: T[] = [];
  for (let i = 0; i < n; i++) {
    out.push(copy.splice(Math.floor(rand() * copy.length), 1)[0]);
  }
  return out.sort();
};

// "Today" for the app. The spec data refreshes daily; we anchor to the
// current project date so "last 90 days" lines up with the workspace.
const TODAY = new Date('2026-06-10T00:00:00Z');

function daysAgo(days: number): string {
  const d = new Date(TODAY);
  d.setUTCDate(d.getUTCDate() - days);
  return d.toISOString().slice(0, 10);
}

interface DomainConfig {
  department: Department;
  domain: string;
  datasets: string[];
  columns: string[];
  measures: string[];
  tags: string[];
  variants: string[];
}

// Each department's primary Fabric workspace. ~1 in 7 reports is placed in the
// shared workspace instead, mirroring cross-workspace reuse and duplication.
const DEPARTMENT_WORKSPACE: Record<Department, string> = {
  Finance: 'Finance Analytics',
  Sales: 'Sales Insights',
  Marketing: 'Marketing Hub',
  Operations: 'Operations Reporting',
  HR: 'People & HR',
  'Supply Chain': 'Supply Chain Ops',
  Executive: 'Executive BI',
};
const SHARED_WORKSPACE = WORKSPACES[WORKSPACES.length - 1]; // 'Shared Datasets'

const OWNERS = [
  ['Priya Natarajan', 'priya.n'],
  ['Marcus Webb', 'marcus.webb'],
  ['Elena Rossi', 'elena.rossi'],
  ['David Okafor', 'david.okafor'],
  ['Sara Lindqvist', 'sara.l'],
  ['Tom Becker', 'tom.becker'],
  ['Aisha Rahman', 'aisha.rahman'],
  ['Chen Wei', 'chen.wei'],
  ['Liam Murphy', 'liam.murphy'],
  ['Grace Park', 'grace.park'],
];

const DOMAINS: DomainConfig[] = [
  {
    department: 'Finance',
    domain: 'Revenue',
    datasets: ['Finance_GL', 'Finance_Revenue_Mart'],
    columns: ['Region', 'Product', 'Customer', 'Invoice Date', 'GL Account', 'Currency', 'Cost Center', 'Channel', 'Fiscal Period', 'Segment'],
    measures: ['Total Revenue', 'Net Revenue', 'YoY Growth %', 'Gross Margin', 'Revenue vs Plan', 'ARR', 'MRR'],
    tags: ['finance', 'revenue', 'gaap'],
    variants: ['Overview', 'Monthly Trend', 'by Region', 'by Product', 'Executive Summary', 'Detail'],
  },
  {
    department: 'Finance',
    domain: 'Expenses',
    datasets: ['Finance_AP', 'Finance_GL'],
    columns: ['Vendor', 'Cost Center', 'GL Account', 'Invoice Date', 'Category', 'Department', 'Currency', 'Approver', 'Fiscal Period'],
    measures: ['Total Spend', 'Spend vs Budget', 'Open Payables', 'Avg Invoice', 'Spend YoY %'],
    tags: ['finance', 'expenses', 'ap'],
    variants: ['Overview', 'by Vendor', 'Budget vs Actual', 'Aging', 'Monthly'],
  },
  {
    department: 'Sales',
    domain: 'Pipeline',
    datasets: ['Sales_CRM', 'Sales_Pipeline_Mart'],
    columns: ['Account', 'Opportunity', 'Stage', 'Owner', 'Close Date', 'Region', 'Product', 'Segment', 'Lead Source'],
    measures: ['Pipeline Value', 'Weighted Pipeline', 'Win Rate %', 'Avg Deal Size', 'Conversion %', 'Coverage Ratio'],
    tags: ['sales', 'pipeline', 'crm'],
    variants: ['Overview', 'by Stage', 'by Rep', 'Forecast', 'Regional', 'Detail'],
  },
  {
    department: 'Sales',
    domain: 'Bookings',
    datasets: ['Sales_Orders', 'Sales_CRM'],
    columns: ['Account', 'Product', 'Order Date', 'Region', 'Rep', 'Segment', 'Channel', 'Quota Period'],
    measures: ['Bookings', 'Bookings vs Quota', 'Attainment %', 'New Logos', 'Renewal Rate %'],
    tags: ['sales', 'bookings', 'quota'],
    variants: ['Overview', 'Quota Attainment', 'by Rep', 'Monthly Trend', 'by Region'],
  },
  {
    department: 'Marketing',
    domain: 'Campaigns',
    datasets: ['Marketing_Campaigns', 'Marketing_Web'],
    columns: ['Campaign', 'Channel', 'Region', 'Segment', 'Launch Date', 'Persona', 'Product', 'Creative'],
    measures: ['Spend', 'Leads', 'MQLs', 'Cost per Lead', 'ROI %', 'Pipeline Influenced'],
    tags: ['marketing', 'campaigns', 'demand-gen'],
    variants: ['Overview', 'by Channel', 'ROI', 'Lead Funnel', 'Monthly'],
  },
  {
    department: 'Marketing',
    domain: 'Web Analytics',
    datasets: ['Marketing_Web'],
    columns: ['Page', 'Channel', 'Device', 'Country', 'Session Date', 'Campaign', 'Referrer'],
    measures: ['Sessions', 'Users', 'Bounce Rate %', 'Conversion %', 'Avg Session Duration'],
    tags: ['marketing', 'web', 'analytics'],
    variants: ['Overview', 'Traffic Trend', 'by Channel', 'Conversion', 'Geo'],
  },
  {
    department: 'Operations',
    domain: 'Service',
    datasets: ['Ops_ServiceNow', 'Ops_Telemetry'],
    columns: ['Ticket', 'Priority', 'Category', 'Assignee', 'Created Date', 'Region', 'Product', 'Channel'],
    measures: ['Open Tickets', 'MTTR', 'SLA Compliance %', 'Backlog', 'CSAT', 'Reopen Rate %'],
    tags: ['operations', 'service', 'itsm'],
    variants: ['Overview', 'SLA', 'Backlog', 'by Team', 'Trend'],
  },
  {
    department: 'Supply Chain',
    domain: 'Inventory',
    datasets: ['SC_Inventory', 'SC_Logistics'],
    columns: ['SKU', 'Warehouse', 'Category', 'Region', 'Snapshot Date', 'Supplier', 'Channel'],
    measures: ['On Hand', 'Days of Supply', 'Stockouts', 'Turns', 'Fill Rate %', 'Carrying Cost'],
    tags: ['supply-chain', 'inventory'],
    variants: ['Overview', 'Stockouts', 'by Warehouse', 'Turns', 'Detail'],
  },
  {
    department: 'HR',
    domain: 'Headcount',
    datasets: ['HR_Workday'],
    columns: ['Department', 'Location', 'Job Family', 'Manager', 'Hire Date', 'Level', 'Region'],
    measures: ['Headcount', 'Attrition %', 'New Hires', 'Open Roles', 'Span of Control', 'Tenure'],
    tags: ['hr', 'people', 'workforce'],
    variants: ['Overview', 'Attrition', 'by Department', 'Hiring', 'Diversity'],
  },
  {
    department: 'Executive',
    domain: 'Scorecard',
    datasets: ['Exec_Mart'],
    columns: ['Region', 'Business Unit', 'Period', 'Product', 'Segment'],
    measures: ['Total Revenue', 'Gross Margin', 'Bookings', 'NPS', 'Headcount', 'Attrition %'],
    tags: ['executive', 'kpi', 'scorecard'],
    variants: ['Company Scorecard', 'Board Pack', 'Monthly Business Review', 'KPI Summary'],
  },
];

function buildTrend(base: number, direction: number): UsagePoint[] {
  const points: UsagePoint[] = [];
  const weeks = 12;
  for (let w = weeks - 1; w >= 0; w--) {
    const progress = (weeks - 1 - w) / (weeks - 1);
    const drift = 1 + direction * progress;
    const noise = 0.75 + rand() * 0.5;
    const views = Math.max(0, Math.round(base * drift * noise));
    points.push({ date: daysAgo(w * 7), views });
  }
  return points;
}

function generate(): Report[] {
  const reports: Report[] = [];
  let counter = 0;

  for (const cfg of DOMAINS) {
    // Each domain gets several reports — enough overlap to drive duplication.
    const count = between(12, 18);
    for (let i = 0; i < count; i++) {
      counter++;
      const variant = pick(cfg.variants);
      const type: ItemType = rand() > 0.65 ? 'Dashboard' : 'Report';
      const [owner, handle] = pick(OWNERS);

      // Activity profile: ~45% active, ~25% low usage, ~30% inactive.
      const roll = rand();
      let weeklyBase: number;
      let lastAccessedDays: number;
      let direction: number;
      if (roll < 0.45) {
        weeklyBase = between(40, 320);
        lastAccessedDays = between(0, 12);
        direction = rand() > 0.5 ? between(0, 1) * 0.6 : -0.15;
      } else if (roll < 0.7) {
        weeklyBase = between(6, 28);
        lastAccessedDays = between(20, 65);
        direction = rand() > 0.5 ? -0.4 : 0.1;
      } else {
        weeklyBase = between(0, 4);
        lastAccessedDays = between(95, 420);
        direction = -0.6;
      }

      const trend = buildTrend(Math.max(1, weeklyBase), direction);
      const views90 = trend.reduce((s, p) => s + p.views, 0);
      const views60 = trend.slice(-9).reduce((s, p) => s + p.views, 0);
      const views30 = trend.slice(-4).reduce((s, p) => s + p.views, 0);
      const totalViews = views90 + between(200, 6000);
      const accessFrequency =
        views90 === 0 ? 0 : Math.min(90, Math.max(1, Math.round(views90 / 6)));

      const createdDaysAgo = between(180, 1200);

      reports.push({
        id: `RPT-${String(counter).padStart(4, '0')}`,
        name: `${cfg.domain} ${variant}`,
        workspace:
          rand() < 0.14
            ? SHARED_WORKSPACE
            : DEPARTMENT_WORKSPACE[cfg.department],
        type,
        department: cfg.department,
        domain: cfg.domain,
        owner,
        ownerEmail: `${handle}@contoso.com`,
        dataset: pick(cfg.datasets),
        tags: cfg.tags,
        columns: subset(cfg.columns, 4, 8),
        measures: subset(cfg.measures, 3, 6),
        createdDate: daysAgo(createdDaysAgo),
        lastAccessed: daysAgo(lastAccessedDays),
        views30,
        views60,
        views90,
        totalViews,
        accessFrequency,
        trend,
      });
    }
  }

  return reports;
}

export const REPORTS: Report[] = generate();
