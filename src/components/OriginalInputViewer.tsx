import { useState } from 'react';
import { ChevronDown, ChevronUp, Eye } from 'lucide-react';
import type { OriginalInputRecord } from '../types/programme';

interface OriginalInputViewerProps {
  originalInput: OriginalInputRecord;
}

export function OriginalInputViewer({ originalInput }: OriginalInputViewerProps) {
  const [expanded, setExpanded] = useState(false);

  const hasText = originalInput.textLines.length > 0;
  const hasCsv = originalInput.csvRows.length > 0;

  return (
    <section
      aria-labelledby="original-input-heading"
      className="no-print rounded-2xl border border-slate-200 bg-white shadow-sm"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4">
        <div className="flex items-center gap-2.5">
          <Eye className="h-5 w-5 text-blue-700" aria-hidden="true" />
          <div>
            <h2 id="original-input-heading" className="text-base font-bold text-slate-900">
              Original Input &amp; Evidence Verification
            </h2>
            <p className="text-xs text-slate-600">
              Inspect the exact lines and CSV rows preserved from your input to verify every figure.
            </p>
          </div>
        </div>

        <button
          type="button"
          aria-expanded={expanded}
          aria-controls="original-input-panel"
          onClick={() => setExpanded((prev) => !prev)}
          className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm font-medium text-slate-800 transition-colors hover:bg-slate-100"
        >
          {expanded ? 'Hide original data' : 'View original data'}
          {expanded ? (
            <ChevronUp className="h-4 w-4" aria-hidden="true" />
          ) : (
            <ChevronDown className="h-4 w-4" aria-hidden="true" />
          )}
        </button>
      </div>

      {expanded && (
        <div id="original-input-panel" className="space-y-6 border-t border-slate-200 p-6">
          {hasText && (
            <div>
              <h3 className="text-sm font-semibold text-slate-800">
                Pasted Notes ({originalInput.textLines.length} line(s))
              </h3>
              <div className="mt-2 max-h-72 overflow-y-auto rounded-xl border border-slate-200 bg-slate-50 p-3 font-mono text-xs text-slate-800">
                {originalInput.textLines.map((line) => (
                  <div key={line.lineNumber} className="flex gap-3 py-1">
                    <span className="w-12 shrink-0 select-none text-right text-slate-400">
                      Line {line.lineNumber}
                    </span>
                    <span className="break-words">{line.text}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {hasCsv && (
            <div>
              <h3 className="text-sm font-semibold text-slate-800">
                CSV Records: {originalInput.csvFileName ?? 'Uploaded CSV'} (
                {originalInput.csvRows.length} row(s))
              </h3>
              <div className="mt-2 max-h-80 overflow-auto rounded-xl border border-slate-200">
                <table className="min-w-full border-collapse text-left text-xs">
                  <caption className="visually-hidden">
                    Uploaded CSV data rows with original row numbers
                  </caption>
                  <thead className="sticky top-0 bg-slate-100 text-slate-700">
                    <tr>
                      <th scope="col" className="border-b border-slate-200 px-3 py-2 font-semibold">
                        Row
                      </th>
                      {originalInput.csvHeaders.map((header) => (
                        <th
                          key={header}
                          scope="col"
                          className="border-b border-slate-200 px-3 py-2 font-semibold whitespace-nowrap"
                        >
                          {header}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white">
                    {originalInput.csvRows.map((row) => (
                      <tr key={row.rowNumber} className="hover:bg-blue-50/40">
                        <th
                          scope="row"
                          className="px-3 py-2 font-medium text-slate-500 whitespace-nowrap"
                        >
                          Row {row.rowNumber}
                        </th>
                        {originalInput.csvHeaders.map((header) => {
                          const val = row.cells[header];
                          return (
                            <td
                              key={header}
                              className={`px-3 py-2 whitespace-nowrap ${
                                val === '' ? 'italic text-slate-400' : 'text-slate-800'
                              }`}
                            >
                              {val === '' ? '(blank)' : val}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
