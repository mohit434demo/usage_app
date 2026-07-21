// Domain types for the Report Optimizer app.
// The estate spans every workspace in the Fabric tenant.

/** Label for the Fabric environment/tenant shown in the UI chrome. */
export const TENANT_NAME = 'Contoso';

/**
 * Back-compat alias. Some UI chrome still imports `WORKSPACE_NAME`; it now
 * refers to the whole Fabric tenant rather than a single workspace.
 */
export const WORKSPACE_NAME = TENANT_NAME;

/**
 * Workspaces that make up the tenant estate. Reports are distributed across
 * these so inventory, usage, and governance are tenant-wide (not scoped to a
 * single workspace).
 */
export const WORKSPACES = [
  'Finance Analytics',
  'Sales Insights',
  'Marketing Hub',
  'Operations Reporting',
  'People & HR',
  'Supply Chain Ops',
  'Executive BI',
  'Shared Datasets',
] as const;

export type ReportStatus = 'Active' | 'Low Usage' | 'Inactive';

export type Department =
  | 'Finance'
  | 'Sales'
  | 'Marketing'
  | 'Operations'
  | 'HR'
  | 'Supply Chain'
  | 'Executive';

export type ItemType = 'Report' | 'Dashboard';

export type GovernanceState = 'none' | 'flagged' | 'marked-for-deletion';

/** A single team comment on a report — the collaborative governance layer. */
export interface Comment {
  id: string;
  reportId: string;
  body: string;
  authorName: string;
  authorEmail: string;
  /** ISO datetime string. */
  createdAt: string;
}

export interface UsagePoint {
  /** ISO date (start of the week bucket). */
  date: string;
  views: number;
}

export interface Report {
  id: string;
  name: string;
  workspace: string;
  type: ItemType;
  department: Department;
  domain: string;
  owner: string;
  ownerEmail: string;
  /** Semantic model / dataset backing the report. */
  dataset: string;
  tags: string[];
  columns: string[];
  measures: string[];
  createdDate: string;
  lastAccessed: string;
  /** Views in the trailing 30 / 60 / 90 day windows. */
  views30: number;
  views60: number;
  views90: number;
  totalViews: number;
  /** Distinct days the report was opened in the last 90 days. */
  accessFrequency: number;
  /** Weekly view counts over the trailing ~12 weeks. */
  trend: UsagePoint[];
}

export type TrendDirection = 'up' | 'down' | 'flat';

/** A pair of reports with a computed overlap score. */
export interface DuplicationPair {
  a: Report;
  b: Report;
  similarity: number;
  sharedColumns: string[];
  sharedMeasures: string[];
}

export interface EstateSummary {
  total: number;
  active: number;
  lowUsage: number;
  inactive: number;
  pctInactive: number;
  duplicationRatio: number;
  trendingUp: number;
  flaggedForReview: number;
  totalViews90: number;
}

// ---------------------------------------------------------------------------
// Connections — the data-source connections that semantic models bind to.
// ---------------------------------------------------------------------------

export type ConnectionType =
  | 'Azure SQL Database'
  | 'SQL Server'
  | 'Azure Synapse'
  | 'Dataverse'
  | 'Snowflake'
  | 'OData'
  | 'Web/REST'
  | 'Azure Data Explorer'
  | 'Oracle'
  | 'OneLake'
  | 'SharePoint'
  | 'PostgreSQL';

export type CredentialType =
  | 'OAuth2'
  | 'Service Principal'
  | 'Basic'
  | 'Key'
  | 'Anonymous';

export interface Connection {
  id: string;
  name: string;
  type: ConnectionType;
  /** "Cloud" or the name of the on-premises data gateway. */
  gateway: string;
  credential: CredentialType;
  createdBy: string;
  createdDate: string;
  /** Semantic models (datasets) bound to this connection that exist in the estate. */
  datasets: string[];
}

export type ConnectionStatus = 'Active' | 'Low Usage' | 'Unused';
export type RemovalLevel = 'Keep' | 'Review' | 'Remove';

/** Computed usage profile for a single connection. */
export interface ConnectionUsage {
  connection: Connection;
  /** Datasets bound to the connection. */
  datasets: string[];
  reportCount: number;
  activeReports: number;
  inactiveReports: number;
  totalViews90: number;
  views30: number;
  /** ISO date of the most recent report access flowing through this connection. */
  lastUsed: string | null;
  lastUsedBy: string | null;
  lastUsedReport: string | null;
  /** Distinct report owners that consume this connection. */
  consumers: string[];
  status: ConnectionStatus;
  /** Aggregated weekly usage across all reports that use this connection. */
  trend: UsagePoint[];
  removal: { level: RemovalLevel; reason: string };
}

export interface ConnectionSummary {
  total: number;
  active: number;
  lowUsage: number;
  unused: number;
  orphaned: number;
  reviewable: number;
  removable: number;
}
