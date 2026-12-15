export type InputDataSource = 'sample' | 'user';

export type AnalysisStatus = 'empty' | 'loading' | 'success' | 'no_insights' | 'error';

export type MetricId = 'reach' | 'learning' | 'attendance' | 'sessions';

export interface RawInputPayload {
  textInput: string;
  csvFileName: string | null;
  csvContent: string | null;
  source: InputDataSource;
  sampleLabel?: string;
}

export interface CsvParseResult {
  headers: string[];
  rows: Record<string, string>[];
  rowCount: number;
  warnings: string[];
  error?: string;
}

export interface EvidenceItem {
  sourceRef: string;
  excerpt: string;
  valueLabel?: string;
}

export interface MetricCardData {
  id: MetricId;
  title: string;
  available: boolean;
  primaryValue: string;
  secondaryDetail?: string;
  denominatorNote?: string;
  caveat?: string;
  evidenceRefs: EvidenceItem[];
}

export type InsightCategory =
  | 'reach_vs_learning'
  | 'attendance_gap'
  | 'assessment_coverage'
  | 'site_disparity'
  | 'conflicting_figures'
  | 'session_delivery'
  | 'qualitative_pattern'
  | 'data_limitation';

export interface InsightItem {
  id: string;
  title: string;
  category: InsightCategory;
  whatWeObserved: string;
  supportingEvidence: EvidenceItem[];
  whyItMatters: string;
  possibleExplanations: string[];
  whatToInvestigateNext: string[];
}

export type DataQualityIssueType =
  | 'missing_info'
  | 'incomplete_records'
  | 'inconsistent_figures'
  | 'missing_assessment'
  | 'needs_verification'
  | 'denominator_missing'
  | 'ambiguous_metric';

export interface DataQualityIssue {
  id: string;
  severity: 'high' | 'medium' | 'info';
  issueType: DataQualityIssueType;
  title: string;
  description: string;
  whyItLimitsAnalysis: string;
  evidence: EvidenceItem[];
}

export interface OriginalInputRecord {
  textLines: { lineNumber: number; text: string }[];
  csvFileName: string | null;
  csvHeaders: string[];
  csvRows: { rowNumber: number; cells: Record<string, string> }[];
}

export interface ProgrammeAnalysisResult {
  status: 'success' | 'no_insights';
  analysisDate: string;
  source: InputDataSource;
  sampleLabel?: string;
  analysisMethodLabel: 'Rule-based analysis – not AI-generated';
  programmeSummary: string;
  metrics: {
    reach: MetricCardData;
    learningOutcomes: MetricCardData;
    attendance: MetricCardData;
    sessionsConducted: MetricCardData;
  };
  insights: InsightItem[];
  dataQuality: DataQualityIssue[];
  questionsWorthAsking: string[];
  originalInput: OriginalInputRecord;
}
