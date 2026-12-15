import { BookOpen, CalendarCheck, HelpCircle, Users, UserCheck } from 'lucide-react';
import type { MetricCardData } from '../types/programme';

interface MetricCardProps {
  metric: MetricCardData;
}

function getMetricIcon(id: MetricCardData['id']) {
  switch (id) {
    case 'reach':
      return Users;
    case 'learning':
      return BookOpen;
    case 'attendance':
      return UserCheck;
    case 'sessions':
      return CalendarCheck;
  }
}

export function MetricCard({ metric }: MetricCardProps) {
  const Icon = getMetricIcon(metric.id);

  return (
    <article className="print-break-inside-avoid flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div>
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-semibold tracking-wide text-slate-600 uppercase">
            {metric.title}
          </h3>
          <span
            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
              metric.available ? 'bg-blue-50 text-blue-700' : 'bg-slate-100 text-slate-500'
            }`}
            aria-hidden="true"
          >
            {metric.available ? <Icon className="h-5 w-5" /> : <HelpCircle className="h-5 w-5" />}
          </span>
        </div>

        <p
          className={`mt-3 font-semibold leading-snug ${
            metric.available ? 'text-xl text-slate-900 sm:text-2xl' : 'text-base text-slate-700'
          }`}
        >
          {metric.primaryValue}
        </p>

        {metric.secondaryDetail && (
          <p className="mt-2 text-sm leading-relaxed text-slate-600">{metric.secondaryDetail}</p>
        )}

        {metric.denominatorNote && (
          <p className="mt-2 text-xs leading-relaxed text-slate-500">{metric.denominatorNote}</p>
        )}
      </div>

      {(metric.caveat || metric.evidenceRefs.length > 0) && (
        <footer className="mt-4 border-t border-slate-100 pt-3">
          {metric.caveat && (
            <p className="text-xs leading-relaxed text-amber-800">{metric.caveat}</p>
          )}
          {metric.evidenceRefs.length > 0 && (
            <p className="mt-1.5 text-xs text-slate-500">
              Source: {metric.evidenceRefs[0].sourceRef}
            </p>
          )}
        </footer>
      )}
    </article>
  );
}
