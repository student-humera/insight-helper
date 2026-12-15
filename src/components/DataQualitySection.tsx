import { ShieldAlert, AlertTriangle, Info } from 'lucide-react';
import type { DataQualityIssue } from '../types/programme';

interface DataQualitySectionProps {
  issues: DataQualityIssue[];
}

export function DataQualitySection({ issues }: DataQualitySectionProps) {
  return (
    <section aria-labelledby="data-quality-heading" className="space-y-4">
      <div>
        <h2 id="data-quality-heading" className="text-xl font-bold text-slate-900">
          Data Quality &amp; Gaps
        </h2>
        <p className="mt-1 text-sm text-slate-600">
          Missing records, conflicting numbers, and assessment gaps are surfaced here so you know
          what needs verification before acting.
        </p>
      </div>

      {issues.length === 0 ? (
        <div className="rounded-2xl border border-teal-200 bg-teal-50/60 p-5 text-sm text-teal-900">
          No major missing fields, conflicting totals, or assessment coverage gaps were detected in
          the records provided. Still review the original input below to confirm field definitions.
        </div>
      ) : (
        <ul className="space-y-4">
          {issues.map((issue) => {
            const isHigh = issue.severity === 'high';
            const isMedium = issue.severity === 'medium';
            const Icon = isHigh ? ShieldAlert : isMedium ? AlertTriangle : Info;
            const badgeStyles = isHigh
              ? 'bg-rose-50 text-rose-800 ring-rose-200'
              : isMedium
                ? 'bg-amber-50 text-amber-800 ring-amber-200'
                : 'bg-blue-50 text-blue-800 ring-blue-200';
            const badgeText = isHigh
              ? 'Needs attention'
              : isMedium
                ? 'Partial / missing data'
                : 'Note';

            return (
              <li
                key={issue.id}
                className="print-break-inside-avoid rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="flex items-start gap-3">
                    <span
                      className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ring-1 ${badgeStyles}`}
                      aria-hidden="true"
                    >
                      <Icon className="h-4 w-4" />
                    </span>
                    <div>
                      <h3 className="text-base font-semibold text-slate-900">{issue.title}</h3>
                      <p className="mt-1 text-sm leading-relaxed text-slate-700">
                        {issue.description}
                      </p>
                    </div>
                  </div>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ${badgeStyles}`}
                  >
                    {badgeText}
                  </span>
                </div>

                <p className="mt-3 rounded-lg bg-slate-50 px-3.5 py-2.5 text-sm text-slate-700">
                  <span className="font-semibold text-slate-900">Why this limits analysis: </span>
                  {issue.whyItLimitsAnalysis}
                </p>

                {issue.evidence.length > 0 && (
                  <ul className="mt-3 space-y-1.5">
                    {issue.evidence.map((ev, idx) => (
                      <li key={idx} className="text-xs text-slate-600">
                        <span className="font-semibold text-slate-800">{ev.sourceRef}:</span>{' '}
                        {ev.excerpt}
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
