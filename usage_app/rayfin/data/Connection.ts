import {
  authenticated,
  date,
  entity,
  set,
  text,
  uuid,
} from '@microsoft/rayfin-core';

/**
 * A data-source connection that one or more semantic models bind to.
 *
 * Shared estate metadata — readable/writable by any authenticated principal.
 * `datasets` is a JSON string[] of the semantic-model names served by the
 * connection (an empty array means the connection is orphaned).
 */
@entity()
@authenticated('*')
export class Connection {
  @uuid() id!: string;
  @text({ max: 200 }) name!: string;
  @set(
    'Azure SQL Database',
    'SQL Server',
    'Azure Synapse',
    'Dataverse',
    'Snowflake',
    'OData',
    'Web/REST',
    'Azure Data Explorer',
    'Oracle',
    'OneLake',
    'SharePoint',
    'PostgreSQL'
  )
  type!:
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
  /** "Cloud" or the name of the on-premises data gateway. */
  @text({ max: 120 }) gateway!: string;
  @set('OAuth2', 'Service Principal', 'Basic', 'Key', 'Anonymous')
  credential!: 'OAuth2' | 'Service Principal' | 'Basic' | 'Key' | 'Anonymous';
  @text({ max: 200 }) createdBy!: string;
  @date() createdDate!: Date;
  /** JSON string[] — semantic models (datasets) bound to this connection. */
  @text({ max: 2000 }) datasets!: string;
}
