import { Compass } from 'lucide-react';

interface HeaderProps {
  onResetToInput?: () => void;
  showBackAction?: boolean;
}

export function Header({ onResetToInput, showBackAction = false }: HeaderProps) {
  return (
    <header className="border-b border-blue-100 bg-white/95 backdrop-blur-sm no-print">
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-4 sm:px-6">
        <div className="flex items-center gap-3">
          <div
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-600 text-white shadow-sm"
            aria-hidden="true"
          >
            <Compass className="h-6 w-6" />
          </div>
          <div>
            <p className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
              Insight Helper
            </p>
            <p className="text-sm text-slate-600">
              Understand what your data is really telling you
            </p>
          </div>
        </div>

        {showBackAction && onResetToInput && (
          <button
            type="button"
            onClick={onResetToInput}
            className="hidden min-h-11 rounded-lg border border-blue-200 bg-blue-50 px-4 py-2 text-sm font-medium text-blue-800 transition-colors hover:bg-blue-100 sm:inline-flex sm:items-center"
          >
            Analyse Another Set of Data
          </button>
        )}
      </div>
    </header>
  );
}
