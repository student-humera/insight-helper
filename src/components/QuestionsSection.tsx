import { MessageSquareQuote } from 'lucide-react';

interface QuestionsSectionProps {
  questions: string[];
}

export function QuestionsSection({ questions }: QuestionsSectionProps) {
  return (
    <section
      aria-labelledby="questions-heading"
      className="print-break-inside-avoid rounded-2xl border border-blue-200 bg-blue-50/60 p-6"
    >
      <div className="flex items-center gap-2.5">
        <MessageSquareQuote className="h-5 w-5 text-blue-700" aria-hidden="true" />
        <h2 id="questions-heading" className="text-xl font-bold text-slate-900">
          Questions Worth Asking
        </h2>
      </div>
      <p className="mt-1 text-sm text-slate-600">
        Use these questions in your next team check-in or field visit to explore what the records
        cannot tell you on their own.
      </p>

      <ol className="mt-4 space-y-3">
        {questions.map((question, idx) => (
          <li
            key={idx}
            className="flex items-start gap-3 rounded-xl bg-white p-4 text-base leading-relaxed text-slate-800 shadow-xs ring-1 ring-blue-100"
          >
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-blue-100 text-xs font-bold text-blue-800">
              {idx + 1}
            </span>
            <span>{question}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}
