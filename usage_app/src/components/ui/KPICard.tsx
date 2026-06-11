import { type ReactNode } from 'react';

export function KPICard({
  label,
  value,
  sub,
  tone = 'blue',
  icon,
  onClick,
}: {
  label: string;
  value: string;
  sub?: string;
  tone?: 'blue' | 'emerald' | 'amber' | 'rose' | 'violet' | 'gray';
  icon?: ReactNode;
  onClick?: () => void;
}) {
  const tones: Record<string, string> = {
    blue: 'text-blue-600 bg-blue-50',
    emerald: 'text-emerald-600 bg-emerald-50',
    amber: 'text-amber-600 bg-amber-50',
    rose: 'text-rose-600 bg-rose-50',
    violet: 'text-violet-600 bg-violet-50',
    gray: 'text-gray-600 bg-gray-100',
  };
  const Wrapper = onClick ? 'button' : 'div';
  return (
    <Wrapper
      onClick={onClick}
      className={`flex w-full flex-col rounded-xl border border-gray-200 bg-white p-4 text-left shadow-sm ${
        onClick ? 'transition-shadow hover:shadow-md' : ''
      }`}
    >
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium uppercase tracking-wide text-gray-500">
          {label}
        </span>
        {icon && (
          <span
            className={`flex h-7 w-7 items-center justify-center rounded-lg ${tones[tone]}`}
          >
            {icon}
          </span>
        )}
      </div>
      <span className="mt-2 text-2xl font-semibold text-gray-900">{value}</span>
      {sub && <span className="mt-1 text-xs text-gray-500">{sub}</span>}
    </Wrapper>
  );
}
