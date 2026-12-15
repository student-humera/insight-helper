import { isMissingCellValue, parseNumericCell } from './csvParser';
import type { CsvParseResult, EvidenceItem } from '../types/programme';

export type CsvShape = 'learner_level' | 'aggregate_level' | 'unknown';

export interface ColumnMap {
  participantId?: string;
  site?: string;
  period?: string;
  enrolled?: string;
  attended?: string;
  attendanceRate?: string;
  sessionsConducted?: string;
  plannedSessions?: string;
  baselineScore?: string;
  followupScore?: string;
  baselineLevel?: string;
  followupLevel?: string;
  assessedCount?: string;
  improvedCount?: string;
  notes?: string;
}

export interface SiteAggregateSummary {
  site: string;
  uniqueLearners: number | null;
  attendanceCheckins: number | null;
  expectedCheckins: number | null;
  attendanceRatePct: number | null;
  sessionsConducted: number | null;
  plannedSessions: number | null;
  matchedAssessments: number;
  improvedCount: number;
  unchangedCount: number;
  declinedCount: number;
  avgBaseline: number | null;
  avgFollowup: number | null;
  missingAssessmentCount: number;
  missingAttendanceCount: number;
}

export interface CsvAnalysisSummary {
  shape: CsvShape;
  columnMap: ColumnMap;
  rowCount: number;
  recognizedColumnCount: number;
  uniqueBeneficiaries: number | null;
  uniqueBeneficiaryNote?: string;
  earliestPeriodReach?: { period: string; reach: number };
  latestPeriodReach?: { period: string; reach: number };
  periodReachSeries: { period: string; reach: number; evidence: EvidenceItem }[];
  reachEvidence: EvidenceItem[];
  attendance: {
    totalAttendedCheckins: number | null;
    totalExpectedCheckins: number | null;
    ratePercent: number | null;
    avgPerRecord: number | null;
    denominatorAvailable: boolean;
    note?: string;
    evidence: EvidenceItem[];
  };
  sessions: {
    totalConducted: number | null;
    totalPlanned: number | null;
    note?: string;
    evidence: EvidenceItem[];
  };
  learning: {
    hasBaseline: boolean;
    hasFollowup: boolean;
    comparableScale: boolean;
    matchedCount: number;
    baselineOnlyCount: number;
    followupOnlyCount: number;
    missingBothCount: number;
    improvedCount: number;
    unchangedCount: number;
    declinedCount: number;
    avgBaseline: number | null;
    avgFollowup: number | null;
    scaleLabel?: string;
    note?: string;
    evidence: EvidenceItem[];
  };
  siteSummaries: SiteAggregateSummary[];
  siteReachMap: Map<string, { value: number; period?: string; sourceRef: string; excerpt: string }[]>;
  dataGaps: {
    type:
      | 'missing_info'
      | 'incomplete_records'
      | 'inconsistent_figures'
      | 'missing_assessment'
      | 'denominator_missing'
      | 'needs_verification';
    title: string;
    description: string;
    whyItLimitsAnalysis: string;
    severity: 'high' | 'medium' | 'info';
    evidence: EvidenceItem[];
  }[];
}

const READING_LEVEL_RANKS: Record<string, number> = {
  'non-reader': 0,
  'non reader': 0,
  beginner: 0,
  emergent: 1,
  letter: 1,
  letters: 1,
  word: 2,
  words: 2,
  sentence: 3,
  sentences: 3,
  paragraph: 3,
  story: 4,
  fluent: 4,
  'level 0': 0,
  'level 1': 1,
  'level 2': 2,
  'level 3': 3,
  'level 4': 4,
  'level 5': 5,
  l0: 0,
  l1: 1,
  l2: 2,
  l3: 3,
  l4: 4,
  l5: 5,
};

function parseLevelRank(raw: string | undefined): number | null {
  if (isMissingCellValue(raw)) return null;
  const cleaned = String(raw).trim().toLowerCase();
  if (cleaned in READING_LEVEL_RANKS) return READING_LEVEL_RANKS[cleaned];
  const levelNum = cleaned.match(/^(?:level|lvl|grade|tier)\s*(\d+)$/i);
  if (levelNum) return Number(levelNum[1]);
  const numeric = parseNumericCell(raw);
  return numeric;
}

function normalizeHeader(h: string): string {
  return h
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '');
}

function findColumn(headers: string[], candidates: string[]): string | undefined {
  const normalized = headers.map((h) => ({ raw: h, norm: normalizeHeader(h) }));
  for (const cand of candidates) {
    const exact = normalized.find((h) => h.norm === cand);
    if (exact) return exact.raw;
  }
  for (const cand of candidates) {
    const partial = normalized.find((h) => h.norm.includes(cand));
    if (partial) return partial.raw;
  }
  return undefined;
}

export function detectColumns(headers: string[]): ColumnMap {
  return {
    participantId: findColumn(headers, [
      'student_id',
      'learner_id',
      'child_id',
      'beneficiary_id',
      'participant_id',
      'student_name',
      'learner_name',
      'child_name',
      'full_name',
      'name',
      'id',
    ]),
    site: findColumn(headers, [
      'club',
      'center',
      'centre',
      'site',
      'location',
      'school',
      'village',
      'cluster',
      'branch',
      'ward',
    ]),
    period: findColumn(headers, [
      'reporting_month',
      'reporting_period',
      'month',
      'period',
      'session_date',
      'date',
      'week',
      'term',
    ]),
    enrolled: findColumn(headers, [
      'unique_beneficiaries',
      'unique_learners',
      'unique_children',
      'enrolled',
      'enrollment',
      'enrolment',
      'registered',
      'beneficiaries',
      'reach',
    ]),
    attended: findColumn(headers, [
      'sessions_attended',
      'days_present',
      'attended',
      'attendance_count',
      'present',
      'participants_attended',
      'headcount',
      'attendance',
    ]),
    attendanceRate: findColumn(headers, ['attendance_rate', 'attendance_pct', 'attendance_percent']),
    sessionsConducted: findColumn(headers, [
      'sessions_conducted',
      'sessions_held',
      'total_sessions',
      'classes_held',
      'sessions',
    ]),
    plannedSessions: findColumn(headers, ['planned_sessions', 'target_sessions', 'expected_sessions']),
    baselineScore: findColumn(headers, [
      'baseline_score',
      'pre_test_score',
      'pretest_score',
      'baseline_marks',
      'pre_test',
      'pretest',
      'baseline',
    ]),
    followupScore: findColumn(headers, [
      'followup_score',
      'follow_up_score',
      'endline_score',
      'post_test_score',
      'posttest_score',
      'followup_marks',
      'endline',
      'post_test',
      'posttest',
      'followup',
      'follow_up',
    ]),
    baselineLevel: findColumn(headers, ['baseline_level', 'initial_level', 'baseline_reading_level']),
    followupLevel: findColumn(headers, [
      'followup_level',
      'follow_up_level',
      'endline_level',
      'final_level',
      'followup_reading_level',
    ]),
    assessedCount: findColumn(headers, ['assessed_count', 'tested_count', 'assessed', 'tested']),
    improvedCount: findColumn(headers, ['improved_count', 'learners_improved', 'improved']),
    notes: findColumn(headers, ['notes', 'note', 'remarks', 'comments', 'status', 'observation']),
  };
}

function summarizeRowExcerpt(row: Record<string, string>, headers: string[]): string {
  return headers
    .slice(0, 6)
    .map((h) => `${h}: ${row[h] === '' ? '(blank)' : row[h]}`)
    .join(' | ');
}

export function analyzeCsvData(parsed: CsvParseResult): CsvAnalysisSummary {
  const columnMap = detectColumns(parsed.headers);
  const recognizedColumnCount = Object.values(columnMap).filter(Boolean).length;

  const hasParticipantCol = Boolean(columnMap.participantId);
  const hasAggregateEnrollCol = Boolean(columnMap.enrolled);

  let shape: CsvShape = 'unknown';
  if (recognizedColumnCount === 0) {
    shape = 'unknown';
  } else if (hasParticipantCol && !hasAggregateEnrollCol) {
    shape = 'learner_level';
  } else {
    shape = 'aggregate_level';
  }

  const dataGaps: CsvAnalysisSummary['dataGaps'] = [];
  const siteReachMap = new Map<
    string,
    { value: number; period?: string; sourceRef: string; excerpt: string }[]
  >();

  if (parsed.warnings.length > 0) {
    dataGaps.push({
      type: 'incomplete_records',
      severity: 'medium',
      title: 'CSV structure warnings detected',
      description: parsed.warnings.slice(0, 4).join(' '),
      whyItLimitsAnalysis:
        'Shifted or duplicate columns can misalign values across rows, so affected rows must be checked manually.',
      evidence: parsed.warnings.slice(0, 3).map((w, i) => ({
        sourceRef: `CSV Structure Warning ${i + 1}`,
        excerpt: w,
      })),
    });
  }

  const summary: CsvAnalysisSummary = {
    shape,
    columnMap,
    rowCount: parsed.rowCount,
    recognizedColumnCount,
    uniqueBeneficiaries: null,
    periodReachSeries: [],
    reachEvidence: [],
    attendance: {
      totalAttendedCheckins: null,
      totalExpectedCheckins: null,
      ratePercent: null,
      avgPerRecord: null,
      denominatorAvailable: false,
      evidence: [],
    },
    sessions: {
      totalConducted: null,
      totalPlanned: null,
      evidence: [],
    },
    learning: {
      hasBaseline: false,
      hasFollowup: false,
      comparableScale: false,
      matchedCount: 0,
      baselineOnlyCount: 0,
      followupOnlyCount: 0,
      missingBothCount: 0,
      improvedCount: 0,
      unchangedCount: 0,
      declinedCount: 0,
      avgBaseline: null,
      avgFollowup: null,
      evidence: [],
    },
    siteSummaries: [],
    siteReachMap,
    dataGaps,
  };

  if (shape === 'unknown') {
    return summary;
  }

  if (shape === 'learner_level') {
    analyzeLearnerLevelCsv(parsed, columnMap, summary);
  } else {
    analyzeAggregateLevelCsv(parsed, columnMap, summary);
  }

  return summary;
}

function analyzeLearnerLevelCsv(
  parsed: CsvParseResult,
  cols: ColumnMap,
  summary: CsvAnalysisSummary
): void {
  const uniqueIds = new Set<string>();
  let duplicateIdRows = 0;
  const missingIdRows: EvidenceItem[] = [];
  const siteLearners = new Map<string, Set<string>>();

  // Attendance accumulators (only rows with valid values)
  let attSum = 0;
  let attRowCount = 0;
  let expectedSum = 0;
  let matchedAttRowCount = 0;
  const missingAttRows: EvidenceItem[] = [];
  const invalidAttRows: EvidenceItem[] = [];

  // Sessions per site+period (deduplicated so 30 learners in one club don't multiply sessions by 30!)
  const siteSessionMap = new Map<string, { conducted: number[]; planned: number[]; refs: string[] }>();

  // Learning outcomes
  let hasAnyBaseline = false;
  let hasAnyFollowup = false;
  let matchedNumericCount = 0;
  let matchedLevelCount = 0;
  let baselineSum = 0;
  let followupSum = 0;
  let improvedCount = 0;
  let unchangedCount = 0;
  let declinedCount = 0;
  let baselineOnlyCount = 0;
  let followupOnlyCount = 0;
  let missingBothCount = 0;
  const missingAssessmentEvidence: EvidenceItem[] = [];

  // Per-site stats
  const siteStats = new Map<
    string,
    {
      learners: Set<string>;
      attSum: number;
      expectedSum: number;
      matchedAttRows: number;
      matchedAssess: number;
      improved: number;
      unchanged: number;
      declined: number;
      baseSum: number;
      followSum: number;
      missingAssess: number;
      missingAtt: number;
    }
  >();

  const ensureSiteStat = (siteName: string) => {
    let s = siteStats.get(siteName);
    if (!s) {
      s = {
        learners: new Set<string>(),
        attSum: 0,
        expectedSum: 0,
        matchedAttRows: 0,
        matchedAssess: 0,
        improved: 0,
        unchanged: 0,
        declined: 0,
        baseSum: 0,
        followSum: 0,
        missingAssess: 0,
        missingAtt: 0,
      };
      siteStats.set(siteName, s);
    }
    return s;
  };

  parsed.rows.forEach((row, idx) => {
    const rowNumber = idx + 2;
    const sourceRef = `CSV Row ${rowNumber}`;
    const excerpt = summarizeRowExcerpt(row, parsed.headers);
    const siteName = cols.site && !isMissingCellValue(row[cols.site]) ? row[cols.site].trim() : 'Unspecified site';
    const stat = ensureSiteStat(siteName);

    // 1. Unique beneficiary ID
    const rawId = cols.participantId ? row[cols.participantId] : '';
    if (isMissingCellValue(rawId)) {
      missingIdRows.push({ sourceRef, excerpt });
    } else {
      const normalizedId = rawId.trim().toLowerCase();
      if (uniqueIds.has(normalizedId)) {
        duplicateIdRows++;
      } else {
        uniqueIds.add(normalizedId);
      }
      stat.learners.add(normalizedId);
      if (!siteLearners.has(siteName)) siteLearners.set(siteName, new Set());
      siteLearners.get(siteName)!.add(normalizedId);
    }

    // 2. Attendance
    const attVal = cols.attended ? parseNumericCell(row[cols.attended]) : null;
    const sessVal = cols.sessionsConducted ? parseNumericCell(row[cols.sessionsConducted]) : null;
    const planVal = cols.plannedSessions ? parseNumericCell(row[cols.plannedSessions]) : null;

    if (cols.attended) {
      if (attVal === null) {
        stat.missingAtt++;
        if (missingAttRows.length < 6) missingAttRows.push({ sourceRef, excerpt });
      } else if (sessVal !== null && attVal > sessVal) {
        invalidAttRows.push({
          sourceRef,
          excerpt,
          valueLabel: `Attended ${attVal} > Sessions ${sessVal}`,
        });
      } else {
        attSum += attVal;
        attRowCount++;
        if (sessVal !== null && sessVal > 0) {
          expectedSum += sessVal;
          matchedAttRowCount++;
          stat.attSum += attVal;
          stat.expectedSum += sessVal;
          stat.matchedAttRows++;
        }
      }
    }

    // 3. Sessions per site (deduplicated across learner rows for each site)
    if (sessVal !== null) {
      const key = siteName;
      const existing = siteSessionMap.get(key) ?? { conducted: [], planned: [], refs: [] };
      existing.conducted.push(sessVal);
      if (planVal !== null) existing.planned.push(planVal);
      existing.refs.push(sourceRef);
      siteSessionMap.set(key, existing);
    }

    // 4. Learning outcomes (numeric score preferred, fallback to level)
    const baseNum = cols.baselineScore ? parseNumericCell(row[cols.baselineScore]) : null;
    const followNum = cols.followupScore ? parseNumericCell(row[cols.followupScore]) : null;
    const baseLvl = cols.baselineLevel ? parseLevelRank(row[cols.baselineLevel]) : null;
    const followLvl = cols.followupLevel ? parseLevelRank(row[cols.followupLevel]) : null;

    const baseVal = baseNum !== null ? baseNum : baseLvl;
    const followVal = followNum !== null ? followNum : followLvl;

    if (baseVal !== null) hasAnyBaseline = true;
    if (followVal !== null) hasAnyFollowup = true;

    if (baseVal !== null && followVal !== null) {
      if (baseNum !== null && followNum !== null) matchedNumericCount++;
      else matchedLevelCount++;

      baselineSum += baseVal;
      followupSum += followVal;
      stat.matchedAssess++;
      stat.baseSum += baseVal;
      stat.followSum += followVal;

      if (followVal > baseVal) {
        improvedCount++;
        stat.improved++;
      } else if (followVal < baseVal) {
        declinedCount++;
        stat.declined++;
      } else {
        unchangedCount++;
        stat.unchanged++;
      }
    } else if (baseVal !== null && followVal === null) {
      baselineOnlyCount++;
      stat.missingAssess++;
      if (missingAssessmentEvidence.length < 6) {
        missingAssessmentEvidence.push({ sourceRef, excerpt, valueLabel: 'Missing follow-up' });
      }
    } else if (baseVal === null && followVal !== null) {
      followupOnlyCount++;
      stat.missingAssess++;
      if (missingAssessmentEvidence.length < 6) {
        missingAssessmentEvidence.push({ sourceRef, excerpt, valueLabel: 'Missing baseline' });
      }
    } else if (cols.baselineScore || cols.followupScore || cols.baselineLevel || cols.followupLevel) {
      missingBothCount++;
      stat.missingAssess++;
      if (missingAssessmentEvidence.length < 6) {
        missingAssessmentEvidence.push({ sourceRef, excerpt, valueLabel: 'Missing both assessments' });
      }
    }
  });

  // Populate Reach
  if (uniqueIds.size > 0) {
    summary.uniqueBeneficiaries = uniqueIds.size;
    summary.uniqueBeneficiaryNote =
      duplicateIdRows > 0
        ? `Deduplicated from ${parsed.rowCount} rows (${duplicateIdRows} repeat learner entries merged so individuals are not double-counted).`
        : `Counted from ${uniqueIds.size} unique learner identifier(s) across ${parsed.rowCount} row(s).`;
    summary.reachEvidence.push({
      sourceRef: `CSV (${parsed.rowCount} learner rows)`,
      excerpt: `${uniqueIds.size} unique learner IDs/names identified across ${siteLearners.size} site(s).`,
      valueLabel: `${uniqueIds.size} unique learners`,
    });

    for (const [siteName, set] of siteLearners.entries()) {
      summary.siteReachMap.set(siteName, [
        {
          value: set.size,
          sourceRef: `CSV (${siteName} rows)`,
          excerpt: `${set.size} unique learners listed for ${siteName}`,
        },
      ]);
    }
  }

  if (missingIdRows.length > 0) {
    summary.dataGaps.push({
      type: 'incomplete_records',
      severity: 'high',
      title: `${missingIdRows.length} row(s) are missing a learner ID or name`,
      description: `${missingIdRows.length} row(s) in the CSV do not have a valid identifier, so they could not be safely included in unique beneficiary reach without risking double-counting.`,
      whyItLimitsAnalysis: 'Missing identifiers make it impossible to verify whether rows represent new or already-counted learners.',
      evidence: missingIdRows.slice(0, 4),
    });
  }

  // Populate Attendance
  if (attRowCount > 0) {
    summary.attendance.totalAttendedCheckins = attSum;
    if (matchedAttRowCount > 0 && expectedSum > 0) {
      summary.attendance.totalExpectedCheckins = expectedSum;
      summary.attendance.denominatorAvailable = true;
      summary.attendance.ratePercent = Number(((attSum / expectedSum) * 100).toFixed(1));
      summary.attendance.note = `Calculated from ${matchedAttRowCount} learner record(s) that contain both sessions attended (${attSum}) and total sessions held (${expectedSum}).`;
    } else {
      summary.attendance.denominatorAvailable = false;
      summary.attendance.avgPerRecord = Number((attSum / attRowCount).toFixed(1));
      summary.attendance.note = `Total attendance check-ins recorded (${attSum} across ${attRowCount} learner records), but total scheduled sessions per learner is missing so an attendance percentage cannot be calculated.`;
      summary.dataGaps.push({
        type: 'denominator_missing',
        severity: 'medium',
        title: 'Attendance denominator missing in CSV',
        description: 'Attendance counts are recorded per learner, but no total-sessions column is available to divide by.',
        whyItLimitsAnalysis: 'Without total sessions held as a denominator, an attendance percentage cannot be reliably computed.',
        evidence: [{ sourceRef: 'CSV Columns', excerpt: `Found "${cols.attended}" without a total-sessions denominator.` }],
      });
    }
    summary.attendance.evidence.push({
      sourceRef: `CSV (${attRowCount} learner attendance records)`,
      excerpt: `Sum of attended sessions = ${attSum}${expectedSum > 0 ? ` out of ${expectedSum} expected learner-sessions` : ''}.`,
    });
  }

  if (missingAttRows.length > 0) {
    summary.dataGaps.push({
      type: 'missing_info',
      severity: 'medium',
      title: `Missing attendance values in ${missingAttRows.length}+ row(s)`,
      description: `Some learner records have blank or placeholder attendance values. These were excluded rather than assumed to be zero.`,
      whyItLimitsAnalysis: 'Treating blank attendance cells as zero would artificially depress attendance rates.',
      evidence: missingAttRows.slice(0, 4),
    });
  }

  if (invalidAttRows.length > 0) {
    summary.dataGaps.push({
      type: 'inconsistent_figures',
      severity: 'high',
      title: `${invalidAttRows.length} row(s) show attended sessions exceeding total sessions`,
      description: `In ${invalidAttRows.length} row(s), sessions attended is higher than total sessions held, which is logically inconsistent.`,
      whyItLimitsAnalysis: 'Conflicting counts indicate either a data entry error or attendance recorded across unlogged sessions.',
      evidence: invalidAttRows.slice(0, 4),
    });
  }

  // Populate Sessions (deduplicated per site)
  if (siteSessionMap.size > 0) {
    let totalConducted = 0;
    let totalPlanned = 0;
    let hasPlanned = false;
    const conflictRefs: EvidenceItem[] = [];
    const sessEvidence: EvidenceItem[] = [];

    for (const [siteName, entry] of siteSessionMap.entries()) {
      const uniqueVals = Array.from(new Set(entry.conducted));
      const siteSess = Math.max(...uniqueVals);
      totalConducted += siteSess;
      if (uniqueVals.length > 1) {
        conflictRefs.push({
          sourceRef: entry.refs.slice(0, 3).join(', '),
          excerpt: `${siteName} lists conflicting total session counts across learner rows: ${uniqueVals.join(' vs ')}.`,
        });
      }
      sessEvidence.push({
        sourceRef: entry.refs[0],
        excerpt: `${siteName}: ${siteSess} session(s) recorded.`,
      });
      if (entry.planned.length > 0) {
        hasPlanned = true;
        totalPlanned += Math.max(...entry.planned);
      }
    }

    summary.sessions.totalConducted = totalConducted;
    summary.sessions.totalPlanned = hasPlanned ? totalPlanned : null;
    summary.sessions.note = `Deduplicated across ${siteSessionMap.size} site(s) so repeated student rows do not inflate session totals.`;
    summary.sessions.evidence = sessEvidence.slice(0, 5);

    if (conflictRefs.length > 0) {
      summary.dataGaps.push({
        type: 'inconsistent_figures',
        severity: 'medium',
        title: 'Conflicting total-session numbers within the same site',
        description: 'Different learner rows for the same site/period list different total session counts.',
        whyItLimitsAnalysis: 'Session delivery totals may be inaccurate until the coordinator confirms the actual number of sessions held.',
        evidence: conflictRefs.slice(0, 4),
      });
    }
  }

  // Populate Learning Outcomes
  const matchedTotal = matchedNumericCount + matchedLevelCount;
  summary.learning.hasBaseline = hasAnyBaseline;
  summary.learning.hasFollowup = hasAnyFollowup;
  summary.learning.comparableScale = matchedTotal > 0;
  summary.learning.matchedCount = matchedTotal;
  summary.learning.baselineOnlyCount = baselineOnlyCount;
  summary.learning.followupOnlyCount = followupOnlyCount;
  summary.learning.missingBothCount = missingBothCount;
  summary.learning.improvedCount = improvedCount;
  summary.learning.unchangedCount = unchangedCount;
  summary.learning.declinedCount = declinedCount;
  summary.learning.avgBaseline = matchedTotal > 0 ? Number((baselineSum / matchedTotal).toFixed(2)) : null;
  summary.learning.avgFollowup = matchedTotal > 0 ? Number((followupSum / matchedTotal).toFixed(2)) : null;
  summary.learning.scaleLabel = matchedNumericCount >= matchedLevelCount ? 'score' : 'reading level rank';

  if (matchedTotal > 0) {
    summary.learning.evidence.push({
      sourceRef: `CSV (${matchedTotal} matched learners)`,
      excerpt: `Matched baseline & follow-up for ${matchedTotal} of ${uniqueIds.size || parsed.rowCount} learners: ${improvedCount} improved, ${unchangedCount} unchanged, ${declinedCount} declined (avg ${summary.learning.avgBaseline} -> ${summary.learning.avgFollowup}).`,
    });
  }

  const totalUnmatched = baselineOnlyCount + followupOnlyCount + missingBothCount;
  if (totalUnmatched > 0) {
    summary.dataGaps.push({
      type: 'missing_assessment',
      severity: 'high',
      title: `${totalUnmatched} learner(s) lack comparable baseline and follow-up assessments`,
      description: `Breakdown of incomplete assessment pairs: ${baselineOnlyCount} have baseline only (no follow-up), ${followupOnlyCount} have follow-up only (no baseline), and ${missingBothCount} are missing both.`,
      whyItLimitsAnalysis:
        'Learning progress can only be verified for learners assessed at both time points; missing records leave half or part of the cohort unmeasured and can bias results.',
      evidence: missingAssessmentEvidence.slice(0, 4),
    });
  }

  // Site summaries
  for (const [siteName, st] of siteStats.entries()) {
    const sessEntry = siteSessionMap.get(siteName);
    const hasSiteSessions = Boolean(sessEntry && sessEntry.conducted.length > 0);
    const siteSessions = hasSiteSessions ? Math.max(...sessEntry!.conducted) : 0;
    const hasSitePlanned = Boolean(sessEntry && sessEntry.planned.length > 0);
    const sitePlanned = hasSitePlanned ? Math.max(...sessEntry!.planned) : 0;

    summary.siteSummaries.push({
      site: siteName,
      uniqueLearners: st.learners.size > 0 ? st.learners.size : null,
      attendanceCheckins: st.matchedAttRows > 0 ? st.attSum : null,
      expectedCheckins: st.matchedAttRows > 0 ? st.expectedSum : null,
      attendanceRatePct:
        st.matchedAttRows > 0 && st.expectedSum > 0
          ? Number(((st.attSum / st.expectedSum) * 100).toFixed(1))
          : null,
      sessionsConducted: hasSiteSessions ? siteSessions : null,
      plannedSessions: hasSitePlanned ? sitePlanned : null,
      matchedAssessments: st.matchedAssess,
      improvedCount: st.improved,
      unchangedCount: st.unchanged,
      declinedCount: st.declined,
      avgBaseline: st.matchedAssess > 0 ? Number((st.baseSum / st.matchedAssess).toFixed(2)) : null,
      avgFollowup: st.matchedAssess > 0 ? Number((st.followSum / st.matchedAssess).toFixed(2)) : null,
      missingAssessmentCount: st.missingAssess,
      missingAttendanceCount: st.missingAtt,
    });
  }
}

function analyzeAggregateLevelCsv(
  parsed: CsvParseResult,
  cols: ColumnMap,
  summary: CsvAnalysisSummary
): void {
  const periodsOrder: string[] = [];
  const periodReachTotals = new Map<string, { sum: number; evidence: EvidenceItem[] }>();
  const sitePeriodSeen = new Map<string, { enrolled: number; rowNumber: number; excerpt: string }>();

  let totalAttended = 0;
  let attCountRows = 0;
  let expectedForRate = 0;
  let attendedForRate = 0;
  let rateRowsCount = 0;
  let ambiguousAttRows = 0;
  const missingAttRows: EvidenceItem[] = [];

  let totalSessions = 0;
  let sessionRows = 0;
  let totalPlanned = 0;
  let plannedRows = 0;

  let baseSum = 0;
  let followSum = 0;
  let matchedAssessRows = 0;
  let hasAnyBase = false;
  let hasAnyFollow = false;
  let baselineOnlyRows = 0;
  let followupOnlyRows = 0;
  let improvedSum = 0;
  let assessedSum = 0;
  let hasImprovedCol = false;

  const siteMap = new Map<string, SiteAggregateSummary>();

  parsed.rows.forEach((row, idx) => {
    const rowNumber = idx + 2;
    const sourceRef = `CSV Row ${rowNumber}`;
    const excerpt = summarizeRowExcerpt(row, parsed.headers);
    const siteName = cols.site && !isMissingCellValue(row[cols.site]) ? row[cols.site].trim() : `Row ${rowNumber}`;
    const periodName = cols.period && !isMissingCellValue(row[cols.period]) ? row[cols.period].trim() : 'Single period';

    if (!periodsOrder.includes(periodName)) periodsOrder.push(periodName);

    let siteEntry = siteMap.get(siteName);
    if (!siteEntry) {
      siteEntry = {
        site: siteName,
        uniqueLearners: null,
        attendanceCheckins: null,
        expectedCheckins: null,
        attendanceRatePct: null,
        sessionsConducted: null,
        plannedSessions: null,
        matchedAssessments: 0,
        improvedCount: 0,
        unchangedCount: 0,
        declinedCount: 0,
        avgBaseline: null,
        avgFollowup: null,
        missingAssessmentCount: 0,
        missingAttendanceCount: 0,
      };
      siteMap.set(siteName, siteEntry);
    }

    const enrolledVal = cols.enrolled ? parseNumericCell(row[cols.enrolled]) : null;
    const attVal = cols.attended ? parseNumericCell(row[cols.attended]) : null;
    const attRateVal = cols.attendanceRate ? parseNumericCell(row[cols.attendanceRate]) : null;
    const sessVal = cols.sessionsConducted ? parseNumericCell(row[cols.sessionsConducted]) : null;
    const planVal = cols.plannedSessions ? parseNumericCell(row[cols.plannedSessions]) : null;

    if (enrolledVal !== null) {
      const spKey = `${siteName.toLowerCase()}__${periodName.toLowerCase()}`;
      const prev = sitePeriodSeen.get(spKey);
      if (prev && prev.enrolled !== enrolledVal) {
        summary.dataGaps.push({
          type: 'inconsistent_figures',
          severity: 'high',
          title: `Conflicting enrollment figures for ${siteName} (${periodName})`,
          description: `CSV Row ${prev.rowNumber} reports ${prev.enrolled} enrolled, whereas ${sourceRef} reports ${enrolledVal} for the same site and period.`,
          whyItLimitsAnalysis:
            'Conflicting totals for the same site and period cannot be combined without verification.',
          evidence: [
            { sourceRef: `CSV Row ${prev.rowNumber}`, excerpt: prev.excerpt },
            { sourceRef, excerpt },
          ],
        });
      } else if (!prev) {
        sitePeriodSeen.set(spKey, { enrolled: enrolledVal, rowNumber, excerpt });
        const pEntry = periodReachTotals.get(periodName) ?? { sum: 0, evidence: [] };
        pEntry.sum += enrolledVal;
        pEntry.evidence.push({ sourceRef, excerpt, valueLabel: `${enrolledVal} enrolled` });
        periodReachTotals.set(periodName, pEntry);
      }

      siteEntry.uniqueLearners = enrolledVal;
      const list = summary.siteReachMap.get(siteName) ?? [];
      list.push({ value: enrolledVal, period: periodName, sourceRef, excerpt });
      summary.siteReachMap.set(siteName, list);
    }

    // Attendance handling (careful about denominator!)
    if (cols.attended) {
      if (attVal === null && attRateVal === null) {
        siteEntry.missingAttendanceCount++;
        missingAttRows.push({ sourceRef, excerpt });
      } else if (attVal !== null) {
        totalAttended += attVal;
        attCountRows++;
        siteEntry.attendanceCheckins = (siteEntry.attendanceCheckins ?? 0) + attVal;

        if (enrolledVal !== null && enrolledVal > 0) {
          if (attVal <= enrolledVal) {
            // Single-session or average-attendance snapshot against enrolled
            attendedForRate += attVal;
            expectedForRate += enrolledVal;
            rateRowsCount++;
            siteEntry.expectedCheckins = (siteEntry.expectedCheckins ?? 0) + enrolledVal;
          } else if (sessVal !== null && sessVal > 0 && attVal <= enrolledVal * sessVal) {
            // Total attendance check-ins across multiple sessions
            attendedForRate += attVal;
            expectedForRate += enrolledVal * sessVal;
            rateRowsCount++;
            siteEntry.expectedCheckins = (siteEntry.expectedCheckins ?? 0) + enrolledVal * sessVal;
          } else {
            ambiguousAttRows++;
            summary.dataGaps.push({
              type: 'inconsistent_figures',
              severity: 'high',
              title: `Attended count (${attVal}) exceeds enrolled count (${enrolledVal}) at ${siteName}`,
              description: `${sourceRef} records ${attVal} attended vs ${enrolledVal} enrolled${sessVal ? ` across ${sessVal} sessions` : ''}.`,
              whyItLimitsAnalysis:
                'When attendance exceeds enrollment without multi-session context, it may mix cumulative check-ins with unique learners or include unregistered visitors.',
              evidence: [{ sourceRef, excerpt }],
            });
          }
        }
      }
    }

    if (sessVal !== null) {
      totalSessions += sessVal;
      sessionRows++;
      siteEntry.sessionsConducted = (siteEntry.sessionsConducted ?? 0) + sessVal;
      summary.sessions.evidence.push({ sourceRef, excerpt, valueLabel: `${sessVal} sessions` });
    }
    if (planVal !== null) {
      totalPlanned += planVal;
      plannedRows++;
      siteEntry.plannedSessions = (siteEntry.plannedSessions ?? 0) + planVal;
    }

    // Learning outcomes
    const baseNum = cols.baselineScore ? parseNumericCell(row[cols.baselineScore]) : null;
    const followNum = cols.followupScore ? parseNumericCell(row[cols.followupScore]) : null;
    const impNum = cols.improvedCount ? parseNumericCell(row[cols.improvedCount]) : null;
    const assNum = cols.assessedCount ? parseNumericCell(row[cols.assessedCount]) : null;

    if (baseNum !== null) hasAnyBase = true;
    if (followNum !== null) hasAnyFollow = true;
    if (impNum !== null) {
      hasImprovedCol = true;
      improvedSum += impNum;
      siteEntry.improvedCount += impNum;
    }
    if (assNum !== null) {
      assessedSum += assNum;
      siteEntry.matchedAssessments += assNum;
    }

    if (baseNum !== null && followNum !== null) {
      baseSum += baseNum;
      followSum += followNum;
      matchedAssessRows++;
      siteEntry.avgBaseline = baseNum;
      siteEntry.avgFollowup = followNum;
    } else if (baseNum !== null && followNum === null) {
      baselineOnlyRows++;
      siteEntry.missingAssessmentCount++;
    } else if (baseNum === null && followNum !== null) {
      followupOnlyRows++;
      siteEntry.missingAssessmentCount++;
    }
  });

  // Reach summary
  if (periodReachTotals.size > 0) {
    for (const p of periodsOrder) {
      const entry = periodReachTotals.get(p);
      if (entry) {
        summary.periodReachSeries.push({
          period: p,
          reach: entry.sum,
          evidence: {
            sourceRef: `CSV (${p})`,
            excerpt: `${p}: ${entry.sum} enrolled across ${entry.evidence.length} record(s).`,
            valueLabel: `${entry.sum} unique learners`,
          },
        });
      }
    }
    const first = summary.periodReachSeries[0];
    const last = summary.periodReachSeries[summary.periodReachSeries.length - 1];
    summary.earliestPeriodReach = { period: first.period, reach: first.reach };
    summary.latestPeriodReach = { period: last.period, reach: last.reach };
    summary.uniqueBeneficiaries = last.reach;
    summary.uniqueBeneficiaryNote =
      summary.periodReachSeries.length > 1
        ? `Showing latest reported period (${last.period}: ${last.reach}) rather than summing across periods (${periodsOrder.join(', ')}), to avoid double-counting the same learners.`
        : `Summed across ${periodReachTotals.get(last.period)?.evidence.length ?? 1} site record(s) in ${last.period}.`;
    summary.reachEvidence = summary.periodReachSeries.map((p) => p.evidence);
  }

  // Attendance summary
  if (attCountRows > 0) {
    summary.attendance.totalAttendedCheckins = totalAttended;
    summary.attendance.avgPerRecord = Number((totalAttended / attCountRows).toFixed(1));
    if (rateRowsCount > 0 && expectedForRate > 0 && ambiguousAttRows === 0) {
      summary.attendance.totalExpectedCheckins = expectedForRate;
      summary.attendance.denominatorAvailable = true;
      summary.attendance.ratePercent = Number(((attendedForRate / expectedForRate) * 100).toFixed(1));
      summary.attendance.note = `Computed from ${rateRowsCount} record(s) with valid enrollment denominators (${attendedForRate} attended / ${expectedForRate} expected).`;
    } else {
      summary.attendance.denominatorAvailable = false;
      summary.attendance.note =
        ambiguousAttRows > 0
          ? `Recorded ${totalAttended} total attendance check-ins, but enrollment/session denominators contain conflicts so an attendance percentage was withheld.`
          : `Recorded ${totalAttended} total attendance check-ins across ${attCountRows} record(s); no valid enrollment denominator was available for an attendance rate %.`;
      if (ambiguousAttRows === 0) {
        summary.dataGaps.push({
          type: 'denominator_missing',
          severity: 'medium',
          title: 'Attendance cannot be converted to a percentage',
          description: `Found ${attCountRows} attendance count(s) totalling ${totalAttended}, without matching enrollment denominators.`,
          whyItLimitsAnalysis:
            'Raw attendance headcounts cannot be distinguished from unique learners or converted to % attendance without knowing how many learners were enrolled.',
          evidence: [{ sourceRef: 'CSV Attendance Column', excerpt: `Total headcount = ${totalAttended} across ${attCountRows} row(s).` }],
        });
      }
    }
    summary.attendance.evidence.push({
      sourceRef: `CSV (${attCountRows} rows)`,
      excerpt: `Total attendance check-ins recorded: ${totalAttended} (average ${summary.attendance.avgPerRecord} per record).`,
    });
  }

  if (missingAttRows.length > 0) {
    summary.dataGaps.push({
      type: 'missing_info',
      severity: 'medium',
      title: `${missingAttRows.length} row(s) are missing attendance figures`,
      description: `Missing attendance cells were left uncounted rather than treated as 0.`,
      whyItLimitsAnalysis: 'Missing logs hide whether sessions had zero turnout or were simply never reported.',
      evidence: missingAttRows.slice(0, 4),
    });
  }

  // Sessions summary
  if (sessionRows > 0) {
    summary.sessions.totalConducted = totalSessions;
    summary.sessions.totalPlanned = plannedRows > 0 ? totalPlanned : null;
    summary.sessions.note = `Summed across ${sessionRows} site/period row(s).`;
  }

  // Learning outcomes
  summary.learning.hasBaseline = hasAnyBase;
  summary.learning.hasFollowup = hasAnyFollow;
  if (matchedAssessRows > 0) {
    summary.learning.comparableScale = true;
    summary.learning.matchedCount = assessedSum > 0 ? assessedSum : matchedAssessRows;
    summary.learning.avgBaseline = Number((baseSum / matchedAssessRows).toFixed(2));
    summary.learning.avgFollowup = Number((followSum / matchedAssessRows).toFixed(2));
    if (hasImprovedCol) {
      summary.learning.improvedCount = improvedSum;
    }
    summary.learning.evidence.push({
      sourceRef: `CSV (${matchedAssessRows} matched site rows)`,
      excerpt: `Average baseline ${summary.learning.avgBaseline} vs follow-up ${summary.learning.avgFollowup} across ${matchedAssessRows} comparable record(s).`,
    });
  }

  if (baselineOnlyRows > 0 || followupOnlyRows > 0) {
    summary.dataGaps.push({
      type: 'missing_assessment',
      severity: 'high',
      title: 'Incomplete baseline or follow-up assessment pairs',
      description: `${baselineOnlyRows} row(s) have baseline without follow-up and ${followupOnlyRows} row(s) have follow-up without baseline.`,
      whyItLimitsAnalysis: 'Learning change can only be assessed where both baseline and follow-up scores exist for the same group.',
      evidence: [{ sourceRef: 'CSV Assessment Columns', excerpt: `${baselineOnlyRows} baseline-only, ${followupOnlyRows} follow-up-only rows.` }],
    });
  }

  for (const s of siteMap.values()) {
    if (s.attendanceCheckins !== null && s.expectedCheckins !== null && s.expectedCheckins > 0) {
      s.attendanceRatePct = Number(((s.attendanceCheckins / s.expectedCheckins) * 100).toFixed(1));
    }
    summary.siteSummaries.push(s);
  }
}
