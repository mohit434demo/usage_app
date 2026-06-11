import { type Connection } from './types';

// ---------------------------------------------------------------------------
// Connections in the Amol_dev workspace.
//
// Each connection is a data-source binding that one or more semantic models
// (datasets) use. `datasets` lists the semantic models served by the
// connection; an empty list means the connection is orphaned — created but no
// longer bound to anything in the estate. All usage, "last used", and removal
// analysis is derived from the reports that flow through these connections
// (see connectionAnalytics.ts).
// ---------------------------------------------------------------------------

export const CONNECTIONS: Connection[] = [
  {
    id: 'CONN-ERP-SQL',
    name: 'Contoso ERP — Azure SQL',
    type: 'Azure SQL Database',
    gateway: 'Cloud',
    credential: 'Service Principal',
    createdBy: 'Marcus Webb',
    createdDate: '2024-02-14',
    datasets: ['Finance_GL', 'Finance_AP', 'Sales_Orders'],
  },
  {
    id: 'CONN-FIN-MART',
    name: 'Finance Data Mart',
    type: 'Azure Synapse',
    gateway: 'Cloud',
    credential: 'OAuth2',
    createdBy: 'Priya Natarajan',
    createdDate: '2024-05-03',
    datasets: ['Finance_Revenue_Mart'],
  },
  {
    id: 'CONN-CRM-DV',
    name: 'Dynamics 365 CRM',
    type: 'Dataverse',
    gateway: 'Cloud',
    credential: 'OAuth2',
    createdBy: 'Elena Rossi',
    createdDate: '2024-01-20',
    datasets: ['Sales_CRM', 'Sales_Pipeline_Mart'],
  },
  {
    id: 'CONN-MKTG-SF',
    name: 'Marketing Snowflake',
    type: 'Snowflake',
    gateway: 'Cloud',
    credential: 'Key',
    createdBy: 'Grace Park',
    createdDate: '2024-07-11',
    datasets: ['Marketing_Campaigns'],
  },
  {
    id: 'CONN-WEB-ODATA',
    name: 'Web Analytics (OData)',
    type: 'OData',
    gateway: 'Cloud',
    credential: 'OAuth2',
    createdBy: 'Grace Park',
    createdDate: '2024-08-02',
    datasets: ['Marketing_Web'],
  },
  {
    id: 'CONN-ITSM',
    name: 'ServiceNow ITSM',
    type: 'Web/REST',
    gateway: 'Cloud',
    credential: 'OAuth2',
    createdBy: 'Tom Becker',
    createdDate: '2024-03-28',
    datasets: ['Ops_ServiceNow'],
  },
  {
    id: 'CONN-ADX',
    name: 'Telemetry (Azure Data Explorer)',
    type: 'Azure Data Explorer',
    gateway: 'Cloud',
    credential: 'Service Principal',
    createdBy: 'Chen Wei',
    createdDate: '2024-06-19',
    datasets: ['Ops_Telemetry'],
  },
  {
    id: 'CONN-SC-ORACLE',
    name: 'Supply Chain Oracle',
    type: 'Oracle',
    gateway: 'SCM-Gateway-01',
    credential: 'Basic',
    createdBy: 'David Okafor',
    createdDate: '2023-11-09',
    datasets: ['SC_Inventory', 'SC_Logistics'],
  },
  {
    id: 'CONN-HR-WD',
    name: 'Workday HR',
    type: 'Web/REST',
    gateway: 'Cloud',
    credential: 'OAuth2',
    createdBy: 'Aisha Rahman',
    createdDate: '2024-04-22',
    datasets: ['HR_Workday'],
  },
  {
    id: 'CONN-EXEC-LH',
    name: 'Executive Lakehouse',
    type: 'OneLake',
    gateway: 'Cloud',
    credential: 'OAuth2',
    createdBy: 'Priya Natarajan',
    createdDate: '2024-09-15',
    datasets: ['Exec_Mart'],
  },
  // --- Orphaned / stale connections — no longer bound to any model ---------
  {
    id: 'CONN-LEGACY-SQL',
    name: 'Legacy Reporting SQL (2019)',
    type: 'SQL Server',
    gateway: 'OnPrem-Gateway-Legacy',
    credential: 'Basic',
    createdBy: 'Liam Murphy',
    createdDate: '2022-08-30',
    datasets: [],
  },
  {
    id: 'CONN-SHAREPOINT-OLD',
    name: 'SharePoint Budget Files',
    type: 'SharePoint',
    gateway: 'Cloud',
    credential: 'OAuth2',
    createdBy: 'Sara Lindqvist',
    createdDate: '2023-03-17',
    datasets: [],
  },
  {
    id: 'CONN-SANDBOX-PG',
    name: 'Analytics Sandbox (Postgres)',
    type: 'PostgreSQL',
    gateway: 'Cloud',
    credential: 'Basic',
    createdBy: 'Chen Wei',
    createdDate: '2025-10-05',
    datasets: [],
  },
];
