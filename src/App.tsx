import { useEffect, useState } from 'react';
import { Header } from './components/Header';
import { InputScreen } from './components/InputScreen';
import { InsightsScreen } from './components/InsightsScreen';
import { analyseProgrammeData } from './analysis/analyseProgrammeData';
import { getHopeReadingClubsSamplePayload } from './data/sampleData';
import type { ProgrammeAnalysisResult, RawInputPayload } from './types/programme';

export function App() {
  const [screen, setScreen] = useState<'input' | 'insights'>('input');
  const [textInput, setTextInput] = useState('');
  const [csvFileName, setCsvFileName] = useState<string | null>(null);
  const [csvContent, setCsvContent] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [analysisResult, setAnalysisResult] = useState<ProgrammeAnalysisResult | null>(null);

  useEffect(() => {
    document.title =
      screen === 'insights'
        ? 'Programme Insights | Insight Helper'
        : 'Insight Helper — Understand what your data is really telling you';
  }, [screen]);

  const runAnalysis = (payload: RawInputPayload) => {
    setIsLoading(true);
    setErrorMessage(null);

    // Brief async tick so loading feedback renders smoothly for screen readers & users
    window.setTimeout(() => {
      try {
        const result = analyseProgrammeData(payload);
        setAnalysisResult(result);
        setScreen('insights');
        window.scrollTo({ top: 0, behavior: 'smooth' });
      } catch (err) {
        const message =
          err instanceof Error
            ? err.message
            : 'An unexpected error occurred while analysing your data. Please check your input and try again.';
        setErrorMessage(message);
      } finally {
        setIsLoading(false);
      }
    }, 180);
  };

  const handleSubmitUserAnalysis = () => {
    runAnalysis({
      textInput,
      csvFileName,
      csvContent,
      source: 'user',
    });
  };

  const handleTrySampleData = () => {
    const sample = getHopeReadingClubsSamplePayload();
    setTextInput(sample.textInput);
    setCsvFileName(sample.csvFileName);
    setCsvContent(sample.csvContent);
    runAnalysis(sample);
  };

  const handleAnalyseAnother = () => {
    setScreen('input');
    setTextInput('');
    setCsvFileName(null);
    setCsvContent(null);
    setErrorMessage(null);
    setAnalysisResult(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen flex flex-col">
      <a href="#main-content" className="skip-link visually-hidden">
        Skip to main content
      </a>

      <Header
        showBackAction={screen === 'insights'}
        onResetToInput={handleAnalyseAnother}
      />

      <main id="main-content" tabIndex={-1} className="flex-1 px-4 py-8 sm:px-6 sm:py-10">
        {screen === 'input' || !analysisResult ? (
          <InputScreen
            textInput={textInput}
            csvFileName={csvFileName}
            csvContent={csvContent}
            isLoading={isLoading}
            errorMessage={errorMessage}
            onTextChange={setTextInput}
            onCsvSelected={(name, content) => {
              setCsvFileName(name);
              setCsvContent(content);
            }}
            onCsvRemoved={() => {
              setCsvFileName(null);
              setCsvContent(null);
            }}
            onError={setErrorMessage}
            onSubmitAnalysis={handleSubmitUserAnalysis}
            onTrySampleData={handleTrySampleData}
          />
        ) : (
          <InsightsScreen
            result={analysisResult}
            onAnalyseAnother={handleAnalyseAnother}
          />
        )}
      </main>

      <footer className="border-t border-slate-200 bg-white/80 py-5 text-center text-xs text-slate-500 no-print">
        Insight Helper &middot; Programme learning assistant for NGO teams &middot; Rule-based
        local analysis (no data sent to external servers)
      </footer>
    </div>
  );
}

export default App;
