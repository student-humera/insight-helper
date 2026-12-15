import { useState } from 'react';
import {
  Calendar,
  Cpu,
  Download,
  FileWarning,
  RotateCcw,
  ShieldCheck,
} from 'lucide-react';
import type { ProgrammeAnalysisResult } from '../types/programme';
import { MetricCard } from './MetricCard';
import { InsightCard } from './InsightCard';
import { DataQualitySection } from './DataQualitySection';
import { QuestionsSection } from './QuestionsSection';
import { OriginalInputViewer } from './OriginalInputViewer';

interface InsightsScreenProps {
  result: ProgrammeAnalysisResult;
  onAnalyseAnother: () => void;
}

export function InsightsScreen({ result, onAnalyseAnother }: InsightsScreenProps) {
  const [pdfFeedback, setPdfFeedback] = useState<string | null>(null);

  const handleExportPdf = async () => {
    try {
      const { exportInsightsToPdf } = await import('../utils/pdfExport');
      exportInsightsToPdf(result);
      setPdfFeedback('PDF report downloaded.');
      window.setTimeout(() => setPdfFeedback(null), 4000);
    } catch {
      setPdfFeedback('Could not generate the PDF file. You can also use your browser Print (Save as PDF).');
    }
  };

  const isSample = result.source === 'sample';

  return (
    <div className="mx-auto max-w-5xl space-y-8">
      {/* Top Context & Actions Bar */}
      <section
        aria-label="Analysis metadata and actions"
        className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6"
      >
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ring-1 ${
                  isSample
                    ? 'bg-amber-50 text-amber-900 ring-amber-200'
                    : 'bg-blue-50 text-blue-900 ring-blue-200'
                }`}
              >
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                {isSample ? 'Fictional Sample Data' : 'User-Provided Data'}
              </span>

              <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-700 ring-1 ring-slate-200">
                <Cpu className="h-3.5 w-3.5" aria-hidden="true" />
                {result.analysisMethodLabel}
              </span>

              <span className="inline-flex items-center gap-1.5 text-xs text-slate-600">
                <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                Analysed: {result.analysisDate}
              </span>
            </div>

            {isSample && result.sampleLabel && (
              <p className="text-sm font-medium text-slate-800">{result.sampleLabel}</p>
            )}
            <p className="text-base leading-relaxed text-slate-700">{result.programmeSummary}</p>
          </div>

          <div className="no-print flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={handleExportPdf}
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-blue-700"
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              Export Insights as PDF
            </button>
            <button
              type="button"
              onClick={onAnalyseAnother}
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-800 transition-colors hover:bg-slate-50"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              Analyse Another Set of Data
            </button>
          </div>
        </div>

        {pdfFeedback && (
          <p role="status" className="mt-3 text-sm font-medium text-blue-800">
            {pdfFeedback}
          </p>
        )}
      </section>

      {/* No Meaningful Insights State */}
      {result.status === 'no_insights' && (
        <section
          aria-labelledby="no-insights-heading"
          className="rounded-2xl border border-amber-200 bg-amber-50/70 p-6"
        >
          <div className="flex items-start gap-3">
            <FileWarning className="mt-0.5 h-6 w-6 shrink-0 text-amber-800" aria-hidden="true" />
            <div>
              <h1 id="no-insights-heading" className="text-xl font-bold text-slate-900">
                Not enough programme information to generate meaningful insights
              </h1>
              <p className="mt-2 text-base leading-relaxed text-slate-700">
                Insight Helper only reports observations grounded in real programme records. The
                submitted input did not contain identifiable beneficiary counts, session logs,
                attendance records, or learning assessments.
              </p>
              <p className="mt-2 text-sm text-slate-600">
                Try pasting field notes that mention site/club names, enrolled learners, sessions
                held, or assessment results, or upload a CSV tracking sheet.
              </p>
            </div>
          </div>
        </section>
      )}

      {/* A. Four Metric Cards */}
      <section aria-labelledby="overview-metrics-heading" className="space-y-4">
        <div>
          <h2 id="overview-metrics-heading" className="text-xl font-bold text-slate-900">
            Programme Overview
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Metrics are displayed only when supported by your records. Unique beneficiaries are kept
            separate from total session attendance check-ins.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <MetricCard metric={result.metrics.reach} />
          <MetricCard metric={result.metrics.learningOutcomes} />
          <MetricCard metric={result.metrics.attendance} />
          <MetricCard metric={result.metrics.sessionsConducted} />
        </div>
      </section>

      {/* B. Key Insights */}
      {result.insights.length > 0 && (
        <section aria-labelledby="key-insights-heading" className="space-y-5">
          <div>
            <h2 id="key-insights-heading" className="text-xl font-bold text-slate-900">
              Key Insights
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Confirmed observations are separated from possible explanations and suggested next
              actions.
            </p>
          </div>

          <div className="space-y-6">
            {result.insights.map((insight, index) => (
              <InsightCard key={insight.id} insight={insight} index={index} />
            ))}
          </div>
        </section>
      )}

      {/* C. Data Quality */}
      <DataQualitySection issues={result.dataQuality} />

      {/* D. Questions Worth Asking */}
      <QuestionsSection questions={result.questionsWorthAsking} />

      {/* E. Original Input Verification */}
      <OriginalInputViewer originalInput={result.originalInput} />
    </div>
  );
}
