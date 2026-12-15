import { AlertCircle, CheckCircle2, FileText, Lightbulb, ArrowRight } from 'lucide-react';
import type { InsightItem } from '../types/programme';

interface InsightCardProps {
  insight: InsightItem;
  index: number;
}

export function InsightCard({ insight, index }: InsightCardProps) {
  return (
    <article className="print-break-inside-avoid rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-7">
      <header className="border-b border-slate-100 pb-4">
        <p className="text-xs font-semibold tracking-wider text-blue-700 uppercase">
          Insight {index + 1}
        </p>
        <h3 className="mt-1 text-lg font-bold text-slate-900 sm:text-xl">{insight.title}</h3>
      </header>

      <div className="mt-5 space-y-5">
        {/* 1. What we observed (Confirmed observation) */}
        <section>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-teal-50 px-3 py-1 text-xs font-semibold text-teal-800 ring-1 ring-teal-200">
              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
              Confirmed observation
            </span>
            <h4 className="text-sm font-semibold text-slate-800">What we observed</h4>
          </div>
          <p className="mt-2 text-base leading-relaxed text-slate-800">{insight.whatWeObserved}</p>
        </section>

        {/* 2. Supporting evidence */}
        <section className="rounded-xl border border-slate-200 bg-slate-50/80 p-4">
          <div className="flex items-center gap-2">
            <FileText className="h-4 w-4 text-slate-600" aria-hidden="true" />
            <h4 className="text-sm font-semibold text-slate-800">Supporting evidence</h4>
          </div>
          {insight.supportingEvidence.length > 0 ? (
            <ul className="mt-2.5 space-y-2">
              {insight.supportingEvidence.map((ev, idx) => (
                <li
                  key={`${ev.sourceRef}-${idx}`}
                  className="rounded-lg bg-white px-3.5 py-2.5 text-sm text-slate-700 ring-1 ring-slate-200/80"
                >
                  <span className="font-semibold text-blue-800">{ev.sourceRef}:</span>{' '}
                  <span>{ev.excerpt}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-2 text-sm text-slate-600">
              Derived directly from the uploaded records.
            </p>
          )}
        </section>

        {/* 3. Why it matters + Possible explanations */}
        <section>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-800 ring-1 ring-amber-200">
              <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />
              Possible explanation
            </span>
            <h4 className="text-sm font-semibold text-slate-800">Why it matters</h4>
          </div>
          <p className="mt-2 text-base leading-relaxed text-slate-700">{insight.whyItMatters}</p>
          {insight.possibleExplanations.length > 0 && (
            <div className="mt-3 rounded-xl bg-amber-50/60 p-4 ring-1 ring-amber-200/70">
              <p className="text-xs font-semibold tracking-wide text-amber-900 uppercase">
                Possible explanations to check (not proven causes)
              </p>
              <ul className="mt-2 list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-slate-700">
                {insight.possibleExplanations.map((exp, idx) => (
                  <li key={idx}>{exp}</li>
                ))}
              </ul>
            </div>
          )}
        </section>

        {/* 4. What to investigate next (Suggested action) */}
        <section>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-800 ring-1 ring-blue-200">
              <Lightbulb className="h-3.5 w-3.5" aria-hidden="true" />
              Suggested action
            </span>
            <h4 className="text-sm font-semibold text-slate-800">What to investigate next</h4>
          </div>
          <ul className="mt-2.5 space-y-2">
            {insight.whatToInvestigateNext.map((step, idx) => (
              <li
                key={idx}
                className="flex items-start gap-2.5 rounded-xl bg-blue-50/50 px-4 py-3 text-sm leading-relaxed text-slate-800 ring-1 ring-blue-100"
              >
                <ArrowRight
                  className="mt-0.5 h-4 w-4 shrink-0 text-blue-700"
                  aria-hidden="true"
                />
                <span>{step}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </article>
  );
}
