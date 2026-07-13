import {
  authenticated,
  date,
  email,
  entity,
  int,
  set,
  text,
  uuid,
} from '@microsoft/rayfin-core';

/**
 * A Power BI report or dashboard in the Fabric estate.
 *
 * Estate inventory is shared across every signed-in user, so the entity is
 * readable/writable by any authenticated principal (no per-user row policy).
 *
 * Variable-length collections (`tags`, `columns`, `measures`, `trend`) are
 * persisted as JSON strings in `@text` columns — MSSQL/DAB has no native array
 * type and the repository layer parses them back into arrays. Fixed-value
 * dimensions (`type`, `department`) use `@set` enums.
 */
@entity()
@authenticated('*')
export class Report {
  @uuid() id!: string;
  @text({ max: 200 }) name!: string;
  /** Fabric workspace that hosts the report (tenant-wide estate spans many). */
  @text({ max: 200 }) workspace!: string;
  @set('Report', 'Dashboard') type!: 'Report' | 'Dashboard';
  @set(
    'Finance',
    'Sales',
    'Marketing',
    'Operations',
    'HR',
    'Supply Chain',
    'Executive'
  )
  department!:
    | 'Finance'
    | 'Sales'
    | 'Marketing'
    | 'Operations'
    | 'HR'
    | 'Supply Chain'
    | 'Executive';
  @text({ max: 200 }) domain!: string;
  @text({ max: 200 }) owner!: string;
  @email() ownerEmail!: string;
  /** Semantic model / dataset backing the report. */
  @text({ max: 200 }) dataset!: string;
  /** JSON string[] — business-domain tags. */
  @text({ max: 1000 }) tags!: string;
  /** JSON string[] — columns used by the report. */
  @text({ max: 2000 }) columns!: string;
  /** JSON string[] — measures / calculations used by the report. */
  @text({ max: 2000 }) measures!: string;
  @date() createdDate!: Date;
  @date() lastAccessed!: Date;
  @int() views30!: number;
  @int() views60!: number;
  @int() views90!: number;
  @int() totalViews!: number;
  @int() accessFrequency!: number;
  /** JSON UsagePoint[] — weekly view counts over the trailing ~12 weeks. */
  @text({ max: 4000 }) trend!: string;
}
