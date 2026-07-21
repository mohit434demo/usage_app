import { type Section } from './NavContext';
import { type Role } from '@/state/AppState';

export interface NavItem {
  id: Section;
  label: string;
  description: string;
  roles: Role[];
  icon: (props: { className?: string }) => React.ReactNode;
}

const I = {
  overview: ({ className }: { className?: string }) => (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.7}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M3 13h8V3H3v10zm0 8h8v-6H3v6zm10 0h8V11h-8v10zm0-18v6h8V3h-8z" />
    </svg>
  ),
  usage: ({ className }: { className?: string }) => (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.7}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M3 3v18h18M7 14l4-4 3 3 5-6" />
    </svg>
  ),
  inactive: ({ className }: { className?: string }) => (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.7}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.9 12.1A2 2 0 0116.1 21H7.9a2 2 0 01-2-1.9L5 7m5 4v6m4-6v6M9 7V4a1 1 0 011-1h4a1 1 0 011 1v3M4 7h16" />
    </svg>
  ),
  catalog: ({ className }: { className?: string }) => (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.7}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M4 5a2 2 0 012-2h9l5 5v11a2 2 0 01-2 2H6a2 2 0 01-2-2V5z M8 8h6M8 12h8M8 16h8" />
    </svg>
  ),
  duplication: ({ className }: { className?: string }) => (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.7}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M8 8V6a2 2 0 012-2h8a2 2 0 012 2v8a2 2 0 01-2 2h-2M4 10a2 2 0 012-2h8a2 2 0 012 2v8a2 2 0 01-2 2H6a2 2 0 01-2-2v-8z" />
    </svg>
  ),
  request: ({ className }: { className?: string }) => (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.7}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 3l1.9 5.8H20l-4.9 3.6 1.9 5.8L12 14.6 7 18.2l1.9-5.8L4 8.8h6.1L12 3z" />
    </svg>
  ),
  ask: ({ className }: { className?: string }) => (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.7}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M8 10h8M8 14h5M21 12a9 9 0 01-13 8.1L3 21l1-4.5A9 9 0 1121 12z" />
    </svg>
  ),
  connections: ({ className }: { className?: string }) => (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.7}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 6.5l4-4a3.5 3.5 0 014.95 4.95l-4 4M10.5 17.5l-4 4a3.5 3.5 0 01-4.95-4.95l4-4M8.5 15.5l7-7" />
    </svg>
  ),
  access: ({ className }: { className?: string }) => (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.7}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 3l7 3v5c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6l7-3z M9.5 12l1.75 1.75L15 10" />
    </svg>
  ),
};

export const NAV_ITEMS: NavItem[] = [
  {
    id: 'overview',
    label: 'Overview',
    description: 'Estate health snapshot',
    roles: ['Admin', 'Developer', 'Viewer'],
    icon: I.overview,
  },
  {
    id: 'usage',
    label: 'Usage Explorer',
    description: 'How reports are used',
    roles: ['Admin', 'Developer', 'Viewer'],
    icon: I.usage,
  },
  {
    id: 'inactive',
    label: 'Inactive Reports',
    description: 'Cleanup workspace',
    roles: ['Admin'],
    icon: I.inactive,
  },
  {
    id: 'catalog',
    label: 'Report Catalog',
    description: 'Searchable inventory',
    roles: ['Admin', 'Developer', 'Viewer'],
    icon: I.catalog,
  },
  {
    id: 'duplication',
    label: 'Duplication Insights',
    description: 'Overlap & consolidation',
    roles: ['Admin', 'Developer', 'Viewer'],
    icon: I.duplication,
  },
  {
    id: 'access',
    label: 'Access',
    description: 'Who can reach what · risk',
    roles: ['Admin', 'Developer'],
    icon: I.access,
  },
  {
    id: 'connections',
    label: 'Connections',
    description: 'Data-source usage & cleanup',
    roles: ['Admin', 'Developer'],
    icon: I.connections,
  },
  {
    id: 'request',
    label: 'Request Assistant',
    description: 'Reuse before rebuild',
    roles: ['Admin', 'Developer'],
    icon: I.request,
  },
  {
    id: 'ask',
    label: 'Ask a Question',
    description: 'Natural-language Q&A',
    roles: ['Admin', 'Developer', 'Viewer'],
    icon: I.ask,
  },
];
