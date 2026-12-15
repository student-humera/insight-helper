import { useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  AlertCircle,
  FileSpreadsheet,
  Sparkles,
  Upload,
  X,
  ClipboardList,
} from 'lucide-react';
import { validateUploadedFileMeta, parseCsvContent } from '../analysis/csvParser';

interface InputScreenProps {
  textInput: string;
  csvFileName: string | null;
  csvContent: string | null;
  isLoading: boolean;
  errorMessage: string | null;
  onTextChange: (value: string) => void;
  onCsvSelected: (fileName: string, content: string) => void;
  onCsvRemoved: () => void;
  onError: (message: string | null) => void;
  onSubmitAnalysis: () => void;
  onTrySampleData: () => void;
}

export function InputScreen({
  textInput,
  csvFileName,
  csvContent,
  isLoading,
  errorMessage,
  onTextChange,
  onCsvSelected,
  onCsvRemoved,
  onError,
  onSubmitAnalysis,
  onTrySampleData,
}: InputScreenProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [isDragging, setIsDragging] = useState(false);

  const handleFileObject = (file: File) => {
    onError(null);
    const metaError = validateUploadedFileMeta(file.name, file.size);
    if (metaError) {
      if (fileInputRef.current) fileInputRef.current.value = '';
      onError(metaError);
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === 'string' ? reader.result : '';
      const parsed = parseCsvContent(content, file.name);
      if (parsed.error) {
        if (fileInputRef.current) fileInputRef.current.value = '';
        onError(parsed.error);
        return;
      }
      onCsvSelected(file.name, content);
    };
    reader.onerror = () => {
      onError(
        `Could not read "${file.name}". Please ensure the file is accessible and saved as a standard CSV.`
      );
    };
    reader.readAsText(file);
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      handleFileObject(file);
    }
  };

  const handleRemoveFile = () => {
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
    onCsvRemoved();
    onError(null);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!textInput.trim() && !csvContent?.trim()) {
      onError(
        'Please paste your programme notes or upload a CSV file first so Insight Helper has records to analyse.'
      );
      textareaRef.current?.focus();
      return;
    }
    onError(null);
    onSubmitAnalysis();
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      {/* Intro card */}
      <section className="rounded-2xl border border-blue-100 bg-white p-6 shadow-sm sm:p-8">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
          Learn what your programme data is really saying
        </h1>
        <p className="mt-2 text-base leading-relaxed text-slate-600">
          Paste updates from WhatsApp, field visit notes, or meeting summaries, and optionally
          attach a CSV tracking sheet. No login is needed, and your data stays in your browser.
        </p>

        <div className="mt-5 rounded-xl border border-blue-100 bg-blue-50/70 p-4">
          <div className="flex items-start gap-3">
            <ClipboardList className="mt-0.5 h-5 w-5 shrink-0 text-blue-700" aria-hidden="true" />
            <div className="text-sm leading-relaxed text-slate-700">
              <p className="font-semibold text-slate-900">What you can paste below:</p>
              <ul className="mt-1 list-disc space-y-1 pl-4">
                <li>WhatsApp group updates from field coordinators or facilitators</li>
                <li>Monthly review meeting notes, attendance counts, or session totals</li>
                <li>Baseline and follow-up reading/learning check summaries</li>
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* Main form */}
      <form
        onSubmit={handleSubmit}
        noValidate
        className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8"
      >
        {errorMessage && (
          <div
            role="alert"
            className="mb-6 flex items-start gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-900"
          >
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-700" aria-hidden="true" />
            <div>
              <p className="font-semibold">Unable to proceed</p>
              <p className="mt-0.5 leading-relaxed">{errorMessage}</p>
            </div>
          </div>
        )}

        {/* Notes textarea */}
        <div className="space-y-2">
          <label htmlFor="programme-notes" className="block text-base font-semibold text-slate-900">
            Programme notes, WhatsApp updates, or meeting notes
          </label>
          <p id="programme-notes-hint" className="text-sm text-slate-600">
            Include any numbers, club or centre names, dates, attendance notes, or challenges
            mentioned by your team.
          </p>
          <textarea
            ref={textareaRef}
            id="programme-notes"
            name="programmeNotes"
            rows={8}
            value={textInput}
            onChange={(e) => {
              onTextChange(e.target.value);
              if (errorMessage) onError(null);
            }}
            aria-describedby="programme-notes-hint"
            aria-invalid={Boolean(errorMessage && !textInput.trim() && !csvContent)}
            placeholder="Example:&#10;15 Oct - Shivaji Nagar club: 30 children enrolled, 24 attended today. 4 sessions held this week.&#10;Nov meeting note: Attendance dipped during school exams; Kothrud club ran short of storybooks."
            className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-base text-slate-900 placeholder:text-slate-400 focus:border-blue-600"
          />
        </div>

        {/* CSV Upload */}
        <div className="mt-7 space-y-2.5">
          <label htmlFor="csv-upload" className="block text-base font-semibold text-slate-900">
            Upload a CSV spreadsheet (optional)
          </label>
          <p id="csv-upload-hint" className="text-sm text-slate-600">
            <span className="font-medium text-slate-800">CSV (.csv) files are supported.</span>{' '}
            Excel files (<code className="rounded bg-slate-100 px-1 py-0.5 text-xs">.xlsx</code> /{' '}
            <code className="rounded bg-slate-100 px-1 py-0.5 text-xs">.xls</code>) are not
            supported in this initial version — please use &ldquo;Save As &rarr; CSV&rdquo; in
            Excel or Google Sheets first.
          </p>

          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragging(false);
              const file = e.dataTransfer.files?.[0];
              if (file) handleFileObject(file);
            }}
            className={`rounded-xl border-2 border-dashed p-5 transition-colors ${
              isDragging
                ? 'border-blue-500 bg-blue-50'
                : 'border-slate-300 bg-slate-50/70 hover:border-blue-400'
            }`}
          >
            {csvFileName ? (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-white p-3.5 ring-1 ring-blue-200">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-700">
                    <FileSpreadsheet className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-slate-900">{csvFileName}</p>
                    <p className="text-xs text-slate-500">CSV file ready for analysis</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleRemoveFile}
                  className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-rose-50 hover:text-rose-800"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                  Remove file
                </button>
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center gap-2 text-center sm:flex-row sm:justify-between sm:text-left">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-blue-100 text-blue-700">
                    <Upload className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <div>
                    <p className="text-sm font-medium text-slate-800">
                      Drag and drop a <span className="font-semibold">.csv</span> file here, or
                      choose from your device
                    </p>
                    <p className="text-xs text-slate-500">
                      Learner tracking sheets or monthly club summaries (max 5 MB)
                    </p>
                  </div>
                </div>
                <label
                  htmlFor="csv-upload"
                  className="inline-flex min-h-11 cursor-pointer items-center justify-center rounded-lg border border-blue-200 bg-white px-4 py-2 text-sm font-semibold text-blue-700 shadow-xs transition-colors hover:bg-blue-50"
                >
                  Choose CSV file
                </label>
              </div>
            )}

            <input
              ref={fileInputRef}
              id="csv-upload"
              name="csvFile"
              type="file"
              accept=".csv,text/csv"
              aria-describedby="csv-upload-hint"
              onChange={handleFileChange}
              className="visually-hidden"
            />
          </div>
        </div>

        {/* Loading indicator */}
        {isLoading && (
          <div
            role="status"
            className="mt-6 rounded-xl border border-blue-200 bg-blue-50 p-4 text-sm text-blue-900"
          >
            <div className="flex items-center justify-between gap-3">
              <span className="font-medium">
                Reading your programme records and checking data quality...
              </span>
            </div>
            <progress className="mt-2 h-2 w-full overflow-hidden rounded-full accent-blue-600" />
          </div>
        )}

        {/* Primary & Secondary Actions */}
        <div className="mt-8 flex flex-col gap-3 border-t border-slate-100 pt-6 sm:flex-row sm:items-center">
          <button
            type="submit"
            disabled={isLoading}
            className="inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-blue-600 px-6 py-3 text-base font-semibold text-white shadow-sm transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60 sm:flex-none"
          >
            {isLoading ? 'Analysing...' : 'Get Insights'}
          </button>

          <button
            type="button"
            disabled={isLoading}
            onClick={onTrySampleData}
            className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-blue-200 bg-blue-50 px-5 py-3 text-base font-medium text-blue-800 transition-colors hover:bg-blue-100 disabled:cursor-not-allowed disabled:opacity-60"
          >
            <Sparkles className="h-4 w-4" aria-hidden="true" />
            Try with Sample Data
          </button>
        </div>
      </form>
    </div>
  );
}
