import { parseCsvContent } from './csvParser';
import { analyzeCsvData, type CsvAnalysisSummary } from './csvAnalyzer';
import { parseProgrammeText, type ParsedTextResult } from './textParser';
import type {
  DataQualityIssue,
  EvidenceItem,
  InsightItem,
  MetricCardData,
  ProgrammeAnalysisResult,
  RawInputPayload,
} from '../types/programme';

const NOT_ENOUGH_INFO = 'Not enough information to determine this.';

function formatAnalysisDate(date: Date): string {
  return date.toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

function normalizeSiteKey(site: string): string {
  return site
    .toLowerCase()
    .replace(/\b(club|center|centre|site|school|hub)\b/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function analyseProgrammeData(
  payload: RawInputPayload,
  now: Date = new Date()
): ProgrammeAnalysisResult {
  const trimmedText = payload.textInput.trim();
  const hasCsv = Boolean(payload.csvContent && payload.csvContent.trim().length > 0);

  let csvParsed = hasCsv
    ? parseCsvContent(payload.csvContent!, payload.csvFileName ?? 'uploaded.csv')
    : null;

  if (csvParsed?.error) {
    throw new Error(csvParsed.error);
  }

  const csvSummary: CsvAnalysisSummary | null = csvParsed ? analyzeCsvData(csvParsed) : null;
  const knownSites = csvSummary ? csvSummary.siteSummaries.map((s) => s.site) : [];
  const textParsed: ParsedTextResult = trimmedText
    ? parseProgrammeText(trimmedText, knownSites)
    : {
        lines: [],
        reachMentions: [],
        attendanceMentions: [],
        sessionMentions: [],
        assessmentMentions: [],
        qualitativeNotes: [],
        detectedSites: [],
        detectedPeriods: [],
      };

  const dataQuality: DataQualityIssue[] = [];
  const insights: InsightItem[] = [];
  const questions: string[] = [];

  // Copy CSV-level data quality gaps
  if (csvSummary) {
    csvSummary.dataGaps.forEach((gap, i) => {
      dataQuality.push({
        id: `dq-csv-${i}`,
        severity: gap.severity,
        issueType: gap.type,
        title: gap.title,
        description: gap.description,
        whyItLimitsAnalysis: gap.whyItLimitsAnalysis,
        evidence: gap.evidence,
      });
    });
  }

  // Check if input has NO recognizable programme signals at all
  const csvHasSignals = Boolean(csvSummary && csvSummary.recognizedColumnCount > 0 && csvSummary.rowCount > 0);
  const textSignalCount =
    textParsed.reachMentions.length +
    textParsed.attendanceMentions.length +
    textParsed.sessionMentions.length +
    textParsed.assessmentMentions.length +
    textParsed.qualitativeNotes.length;

  const originalInput = {
    textLines: textParsed.lines,
    csvFileName: payload.csvFileName,
    csvHeaders: csvParsed?.headers ?? [],
    csvRows: (csvParsed?.rows ?? []).map((cells, idx) => ({ rowNumber: idx + 2, cells })),
  };

  if (!csvHasSignals && textSignalCount === 0) {
    const emptyMetric = (id: MetricCardData['id'], title: string): MetricCardData => ({
      id,
      title,
      available: false,
      primaryValue: NOT_ENOUGH_INFO,
      evidenceRefs: [],
    });

    if (csvParsed && csvSummary && csvSummary.recognizedColumnCount === 0) {
      dataQuality.push({
        id: 'dq-unrecognized-csv',
        severity: 'high',
        issueType: 'missing_info',
        title: 'CSV columns do not match standard programme tracking fields',
        description: `Found columns (${csvParsed.headers.join(', ')}), none of which clearly identify learners, enrollment, attendance, sessions, or assessments.`,
        whyItLimitsAnalysis:
          'Without recognizable programme fields, Insight Helper refuses to guess what numbers represent.',
        evidence: [{ sourceRef: 'CSV Headers', excerpt: csvParsed.headers.join(', ') }],
      });
    } else if (trimmedText) {
      dataQuality.push({
        id: 'dq-unrecognized-text',
        severity: 'info',
        issueType: 'missing_info',
        title: 'No measurable programme figures or field patterns detected in notes',
        description:
          'The text provided does not mention enrollment/reach, attendance counts, sessions conducted, reading/learning assessments, or field delivery notes.',
        whyItLimitsAnalysis:
          'Rule-based analysis only reports insights grounded directly in identifiable programme records.',
        evidence: textParsed.lines.slice(0, 3).map((l) => ({
          sourceRef: `Text Line ${l.lineNumber}`,
          excerpt: l.text,
        })),
      });
    }

    return {
      status: 'no_insights',
      analysisDate: formatAnalysisDate(now),
      source: payload.source,
      sampleLabel: payload.sampleLabel,
      analysisMethodLabel: 'Rule-based analysis – not AI-generated',
      programmeSummary:
        'Not enough recognizable programme information was found in the provided input to generate reliable metrics or insights.',
      metrics: {
        reach: emptyMetric('reach', 'Reach'),
        learningOutcomes: emptyMetric('learning', 'Learning Outcomes'),
        attendance: emptyMetric('attendance', 'Attendance'),
        sessionsConducted: emptyMetric('sessions', 'Sessions Conducted'),
      },
      insights: [],
      dataQuality,
      questionsWorthAsking: [
        'Can you include unique beneficiary enrollment counts separately from session attendance headcounts?',
        'Do you have session logs, attendance registers, or baseline and follow-up assessment records you can paste or upload as a CSV?',
      ],
      originalInput,
    };
  }

  // ---------------------------------------------------------------------------
  // 1. Detect Conflicts (within Text, or between Text & CSV)
  // ---------------------------------------------------------------------------
  interface ConflictRecord {
    scope: string;
    aLabel: string;
    aValue: number;
    aEvidence: EvidenceItem;
    bLabel: string;
    bValue: number;
    bEvidence: EvidenceItem;
  }
  const conflicts: ConflictRecord[] = [];

  // Group text reach mentions (excluding explicit growth statements "from X to Y") by normalized site
  const textSiteReach = new Map<string, { value: number; siteLabel: string; period?: string; ev: EvidenceItem }[]>();
  for (const m of textParsed.reachMentions) {
    if (m.kind === 'reach_growth') continue;
    const key = m.site ? normalizeSiteKey(m.site) : '__overall__';
    const list = textSiteReach.get(key) ?? [];
    list.push({
      value: m.value,
      siteLabel: m.site ?? 'Programme overall',
      period: m.period,
      ev: { sourceRef: `Text Line ${m.lineNumber}`, excerpt: m.rawLine, valueLabel: `${m.value}` },
    });
    textSiteReach.set(key, list);
  }

  // Check conflicts inside text (same site, same or unspecified period, different counts)
  for (const [, entries] of textSiteReach.entries()) {
    if (entries.length >= 2) {
      for (let i = 0; i < entries.length - 1; i++) {
        for (let j = i + 1; j < entries.length; j++) {
          const a = entries[i];
          const b = entries[j];
          const samePeriod =
            !a.period || !b.period || a.period.toLowerCase() === b.period.toLowerCase();
          if (samePeriod && a.value !== b.value) {
            conflicts.push({
              scope: a.siteLabel,
              aLabel: a.ev.sourceRef,
              aValue: a.value,
              aEvidence: a.ev,
              bLabel: b.ev.sourceRef,
              bValue: b.value,
              bEvidence: b.ev,
            });
          }
        }
      }
    }
  }

  // Check conflicts between Text and CSV per site
  if (csvSummary && csvSummary.siteReachMap.size > 0) {
    for (const [csvSite, csvList] of csvSummary.siteReachMap.entries()) {
      const normCsvSite = normalizeSiteKey(csvSite);
      const textList = textSiteReach.get(normCsvSite);
      if (!textList || textList.length === 0) continue;
      const csvLatest = csvList[csvList.length - 1];
      for (const tm of textList) {
        if (tm.value !== csvLatest.value) {
          // Only flag conflict if periods match or text period is unspecified/latest
          const periodMatches =
            !tm.period ||
            !csvLatest.period ||
            csvLatest.period.toLowerCase().includes(tm.period.toLowerCase()) ||
            tm.period.toLowerCase().includes(csvLatest.period.toLowerCase());
          if (periodMatches) {
            conflicts.push({
              scope: csvSite,
              aLabel: 'CSV register',
              aValue: csvLatest.value,
              aEvidence: {
                sourceRef: csvLatest.sourceRef,
                excerpt: csvLatest.excerpt,
                valueLabel: `${csvLatest.value}`,
              },
              bLabel: tm.ev.sourceRef,
              bValue: tm.value,
              bEvidence: tm.ev,
            });
          }
        }
      }
    }
  }

  // Also check overall programme text conflict vs CSV total reach if no site conflict already matched
  const overallTextList = textSiteReach.get('__overall__') ?? [];
  if (
    conflicts.length === 0 &&
    csvSummary?.uniqueBeneficiaries !== null &&
    csvSummary?.uniqueBeneficiaries !== undefined &&
    overallTextList.length > 0
  ) {
    for (const tm of overallTextList) {
      if (tm.value !== csvSummary.uniqueBeneficiaries) {
        conflicts.push({
          scope: 'Total programme reach',
          aLabel: 'CSV register',
          aValue: csvSummary.uniqueBeneficiaries,
          aEvidence: csvSummary.reachEvidence[0] ?? {
            sourceRef: 'CSV',
            excerpt: `CSV unique beneficiaries: ${csvSummary.uniqueBeneficiaries}`,
          },
          bLabel: tm.ev.sourceRef,
          bValue: tm.value,
          bEvidence: tm.ev,
        });
      }
    }
  }

  conflicts.forEach((c, idx) => {
    dataQuality.push({
      id: `dq-conflict-${idx}`,
      severity: 'high',
      issueType: 'inconsistent_figures',
      title: `Conflicting beneficiary count for ${c.scope}: ${c.aValue} vs ${c.bValue}`,
      description: `${c.aLabel} reports ${c.aValue}, while ${c.bLabel} reports ${c.bValue}. Insight Helper has not merged or averaged these numbers.`,
      whyItLimitsAnalysis:
        'Using one figure silently could misrepresent actual reach and distort attendance or assessment coverage percentages.',
      evidence: [c.aEvidence, c.bEvidence],
    });
  });

  // Qualitative data-gap notes from text
  const textDataGapNotes = textParsed.qualitativeNotes.filter((n) => n.theme === 'data_gap');
  if (textDataGapNotes.length > 0) {
    dataQuality.push({
      id: 'dq-text-gaps',
      severity: 'medium',
      issueType: 'needs_verification',
      title: 'Field notes report missing, unrecorded, or approximate records',
      description: `${textDataGapNotes.length} field note(s) explicitly mention missing logs, untested learners, or rough estimates.`,
      whyItLimitsAnalysis:
        'Unrecorded sessions or skipped assessments create blind spots where missing data cannot be assumed to be zero.',
      evidence: textDataGapNotes.slice(0, 4).map((n) => ({
        sourceRef: `Text Line ${n.lineNumber}`,
        excerpt: n.rawLine,
      })),
    });
  }

  // ---------------------------------------------------------------------------
  // 2. Build the 4 Metric Cards (strictly honest, zero invented denominators)
  // ---------------------------------------------------------------------------
  // A. REACH
  let reachCard: MetricCardData;
  const growthMentions = textParsed.reachMentions.filter((m) => m.kind === 'reach_growth');
  if (csvSummary && csvSummary.uniqueBeneficiaries !== null) {
    const hasSiteConflict = conflicts.some(
      (c) => c.scope === 'Total programme reach' || csvSummary.siteReachMap.has(c.scope)
    );
    const growthDelta =
      csvSummary.earliestPeriodReach &&
      csvSummary.latestPeriodReach &&
      csvSummary.earliestPeriodReach.period !== csvSummary.latestPeriodReach.period
        ? csvSummary.latestPeriodReach.reach - csvSummary.earliestPeriodReach.reach
        : null;

    let secondary = csvSummary.uniqueBeneficiaryNote ?? '';
    if (growthDelta !== null && growthDelta !== 0 && csvSummary.earliestPeriodReach && csvSummary.latestPeriodReach) {
      const pct = Math.round((growthDelta / csvSummary.earliestPeriodReach.reach) * 100);
      secondary = `${growthDelta > 0 ? 'Up' : 'Down'} from ${csvSummary.earliestPeriodReach.reach} (${csvSummary.earliestPeriodReach.period}) to ${csvSummary.latestPeriodReach.reach} (${csvSummary.latestPeriodReach.period}), a ${growthDelta > 0 ? '+' : ''}${pct}% change. ${secondary}`;
    } else if (growthMentions.length > 0 && growthMentions[0].previousValue !== undefined) {
      const g = growthMentions[0];
      const prev = g.previousValue!;
      const pct = prev > 0 ? Math.round(((g.value - prev) / prev) * 100) : null;
      secondary = `Field notes report reach increased from ${prev} to ${g.value}${pct !== null ? ` (+${pct}%)` : ''}. ${secondary}`;
    }

    reachCard = {
      id: 'reach',
      title: 'Reach',
      available: true,
      primaryValue: `${csvSummary.uniqueBeneficiaries} unique beneficiaries`,
      secondaryDetail: secondary,
      caveat: hasSiteConflict
        ? 'Note: Field notes contain a conflicting figure for at least one site (see Data Quality). Kept separate rather than combined.'
        : 'Counts unique beneficiaries only — not total attendance check-ins.',
      evidenceRefs: csvSummary.reachEvidence.slice(0, 4),
    };
  } else if (growthMentions.length > 0) {
    const g = growthMentions[0];
    const diff = g.previousValue !== undefined ? g.value - g.previousValue : null;
    const pct =
      diff !== null && g.previousValue && g.previousValue > 0
        ? Math.round((diff / g.previousValue) * 100)
        : null;
    reachCard = {
      id: 'reach',
      title: 'Reach',
      available: true,
      primaryValue: `${g.value} unique beneficiaries`,
      secondaryDetail:
        g.previousValue !== undefined
          ? `Reported increase from ${g.previousValue} to ${g.value}${pct !== null ? ` (+${pct}%)` : ''}.`
          : undefined,
      caveat: 'Derived from pasted field notes. Counts unique enrolled beneficiaries, not session attendance.',
      evidenceRefs: growthMentions.map((m) => ({
        sourceRef: `Text Line ${m.lineNumber}`,
        excerpt: m.rawLine,
      })),
    };
  } else if (textParsed.reachMentions.length > 0) {
    const hasConflict = conflicts.length > 0;
    const singleScopeConflict =
      hasConflict && (textSiteReach.size <= 1 || conflicts.some((c) => c.scope === 'Total programme reach'));
    if (singleScopeConflict) {
      const vals = Array.from(new Set(textParsed.reachMentions.map((m) => m.value)));
      reachCard = {
        id: 'reach',
        title: 'Reach',
        available: true,
        primaryValue: `Conflicting figures (${vals.join(' vs ')})`,
        secondaryDetail: 'Different notes report different enrollment totals for the same scope.',
        caveat: 'Not combined or averaged. Verify which figure matches the active enrollment register.',
        evidenceRefs: textParsed.reachMentions.slice(0, 4).map((m) => ({
          sourceRef: `Text Line ${m.lineNumber}`,
          excerpt: m.rawLine,
        })),
      };
    } else if (textSiteReach.size > 1 || (textSiteReach.size === 1 && !textSiteReach.has('__overall__'))) {
      // Sum latest figure per distinct site only when sites do not conflict
      let sum = 0;
      const evs: EvidenceItem[] = [];
      for (const [, list] of textSiteReach.entries()) {
        const latest = list[list.length - 1];
        sum += latest.value;
        evs.push(latest.ev);
      }
      reachCard = {
        id: 'reach',
        title: 'Reach',
        available: true,
        primaryValue: `${sum} unique beneficiaries`,
        secondaryDetail: `Reported across ${textSiteReach.size} site(s) in text notes.`,
        caveat: hasConflict
          ? 'At least one site has conflicting enrollment reports in your notes (see Data Quality).'
          : 'Counts unique enrolled beneficiaries, not session attendance.',
        evidenceRefs: evs.slice(0, 4),
      };
    } else {
      const only = textParsed.reachMentions[0];
      reachCard = {
        id: 'reach',
        title: 'Reach',
        available: true,
        primaryValue: `${only.value} unique beneficiaries`,
        secondaryDetail: only.site ? `Reported for ${only.site}.` : undefined,
        caveat: 'Counts unique enrolled beneficiaries, not session attendance.',
        evidenceRefs: [{ sourceRef: `Text Line ${only.lineNumber}`, excerpt: only.rawLine }],
      };
    }
  } else {
    reachCard = {
      id: 'reach',
      title: 'Reach',
      available: false,
      primaryValue: NOT_ENOUGH_INFO,
      secondaryDetail:
        textParsed.attendanceMentions.length > 0 || (csvSummary?.attendance.totalAttendedCheckins ?? 0) > 0
          ? 'Attendance headcounts are present, but unique enrolled beneficiaries cannot be determined from session attendance alone.'
          : undefined,
      evidenceRefs: [],
    };
  }

  // B. LEARNING OUTCOMES
  let learningCard: MetricCardData;
  if (csvSummary && csvSummary.learning.comparableScale && csvSummary.learning.matchedCount > 0) {
    const l = csvSummary.learning;
    const totalReached = csvSummary.uniqueBeneficiaries;
    const coverageNote =
      totalReached && totalReached > 0
        ? `Assessed with both baseline & follow-up: ${l.matchedCount} of ${totalReached} unique beneficiaries (${Math.round((l.matchedCount / totalReached) * 100)}%).`
        : `Comparable baseline and follow-up records available for ${l.matchedCount} record(s).`;

    if (csvSummary.shape === 'learner_level') {
      const improvedPct = Math.round((l.improvedCount / l.matchedCount) * 100);
      const delta =
        l.avgBaseline !== null && l.avgFollowup !== null
          ? Number((l.avgFollowup - l.avgBaseline).toFixed(2))
          : null;
      learningCard = {
        id: 'learning',
        title: 'Learning Outcomes',
        available: true,
        primaryValue: `${l.improvedCount} of ${l.matchedCount} improved (${improvedPct}%)`,
        secondaryDetail: `${l.unchangedCount} stayed at the same level, ${l.declinedCount} declined.${delta !== null ? ` Average ${l.scaleLabel}: ${l.avgBaseline} -> ${l.avgFollowup} (${delta >= 0 ? '+' : ''}${delta}).` : ''}`,
        denominatorNote: coverageNote,
        caveat:
          totalReached && l.matchedCount < totalReached
            ? `Caution: ${totalReached - l.matchedCount} learner(s) lack comparable baseline + follow-up pairs and are excluded.`
            : undefined,
        evidenceRefs: l.evidence,
      };
    } else {
      const delta =
        l.avgBaseline !== null && l.avgFollowup !== null
          ? Number((l.avgFollowup - l.avgBaseline).toFixed(2))
          : null;
      learningCard = {
        id: 'learning',
        title: 'Learning Outcomes',
        available: true,
        primaryValue:
          delta !== null
            ? `${delta >= 0 ? '+' : ''}${delta} avg change (${l.avgBaseline} -> ${l.avgFollowup})`
            : `${l.matchedCount} comparable records`,
        secondaryDetail: coverageNote,
        evidenceRefs: l.evidence,
      };
    }
  } else {
    // Check text-based comparable assessment statements
    const compMention = textParsed.assessmentMentions.find(
      (a) => a.improvedCount !== undefined && a.testedCount !== undefined && a.testedCount > 0
    );
    const baseTextMentions = textParsed.assessmentMentions.filter((a) => a.phase === 'baseline');
    const followTextMentions = textParsed.assessmentMentions.filter((a) => a.phase === 'followup');

    if (compMention && compMention.testedCount && compMention.improvedCount !== undefined) {
      const pct = Math.round((compMention.improvedCount / compMention.testedCount) * 100);
      learningCard = {
        id: 'learning',
        title: 'Learning Outcomes',
        available: true,
        primaryValue: `${compMention.improvedCount} of ${compMention.testedCount} improved (${pct}%)`,
        secondaryDetail: compMention.summaryText,
        evidenceRefs: [
          {
            sourceRef: `Text Line ${compMention.lineNumber}`,
            excerpt: compMention.rawLine,
          },
        ],
      };
    } else {
      let missingNote: string | undefined;
      if (
        (csvSummary?.learning.hasBaseline && !csvSummary.learning.hasFollowup) ||
        (baseTextMentions.length > 0 && followTextMentions.length === 0)
      ) {
        missingNote =
          'Baseline assessment data is present, but comparable follow-up assessment data is missing.';
        dataQuality.push({
          id: 'dq-missing-followup',
          severity: 'high',
          issueType: 'missing_assessment',
          title: 'Baseline exists without comparable follow-up assessments',
          description:
            'Initial/baseline assessment records were found, but no matching follow-up assessment data was provided.',
          whyItLimitsAnalysis:
            'Without comparable follow-up results for the same cohort, learning progress cannot be measured.',
          evidence: baseTextMentions.slice(0, 2).map((b) => ({
            sourceRef: `Text Line ${b.lineNumber}`,
            excerpt: b.rawLine,
          })),
        });
      } else if (
        (!csvSummary?.learning.hasBaseline && csvSummary?.learning.hasFollowup) ||
        (followTextMentions.length > 0 && baseTextMentions.length === 0)
      ) {
        missingNote =
          'Follow-up assessment data is present, but baseline assessment data is missing for comparison.';
        dataQuality.push({
          id: 'dq-missing-baseline',
          severity: 'high',
          issueType: 'missing_assessment',
          title: 'Follow-up exists without baseline assessments',
          description:
            'Follow-up test results were found, but no baseline assessment data exists to measure starting levels.',
          whyItLimitsAnalysis:
            'Without a baseline, endline scores cannot tell us whether learners progressed during the programme or already had that skill.',
          evidence: followTextMentions.slice(0, 2).map((f) => ({
            sourceRef: `Text Line ${f.lineNumber}`,
            excerpt: f.rawLine,
          })),
        });
      } else if (textParsed.assessmentMentions.length === 0 && !csvSummary?.learning.hasBaseline) {
        dataQuality.push({
          id: 'dq-no-assessments',
          severity: 'high',
          issueType: 'missing_assessment',
          title: 'No learning assessment records provided',
          description:
            'The submitted records include operational/attendance updates but no baseline or follow-up learning assessment data.',
          whyItLimitsAnalysis:
            'Attendance and reach alone cannot show whether children or participants are actually learning.',
          evidence: [],
        });
      }

      learningCard = {
        id: 'learning',
        title: 'Learning Outcomes',
        available: false,
        primaryValue: NOT_ENOUGH_INFO,
        secondaryDetail: missingNote,
        evidenceRefs: [],
      };
    }
  }

  // C. ATTENDANCE
  let attendanceCard: MetricCardData;
  if (csvSummary && csvSummary.attendance.totalAttendedCheckins !== null) {
    const a = csvSummary.attendance;
    if (a.denominatorAvailable && a.ratePercent !== null) {
      attendanceCard = {
        id: 'attendance',
        title: 'Attendance',
        available: true,
        primaryValue: `${a.ratePercent}% attendance rate`,
        secondaryDetail: `${a.totalAttendedCheckins} attended out of ${a.totalExpectedCheckins} expected check-ins.`,
        denominatorNote: a.note,
        caveat: 'Attendance check-ins measure session participation, not unique beneficiaries.',
        evidenceRefs: a.evidence,
      };
    } else {
      attendanceCard = {
        id: 'attendance',
        title: 'Attendance',
        available: true,
        primaryValue: `${a.totalAttendedCheckins} total attendance check-ins`,
        secondaryDetail:
          a.avgPerRecord !== null
            ? `Average ${a.avgPerRecord} per record. Percentage withheld because the required denominator is missing or inconsistent.`
            : undefined,
        denominatorNote: a.note,
        evidenceRefs: a.evidence,
      };
    }
  } else if (textParsed.attendanceMentions.length > 0) {
    const withDenominator = textParsed.attendanceMentions.filter(
      (m) => m.attended !== undefined && m.expected !== undefined && m.expected > 0
    );
    const withExplicitPct = textParsed.attendanceMentions.filter((m) => m.ratePercent !== undefined);
    const withRawCounts = textParsed.attendanceMentions.filter((m) => m.attended !== undefined);

    if (withDenominator.length > 0) {
      const sumAtt = withDenominator.reduce((acc, m) => acc + (m.attended ?? 0), 0);
      const sumExp = withDenominator.reduce((acc, m) => acc + (m.expected ?? 0), 0);
      const pct = Number(((sumAtt / sumExp) * 100).toFixed(1));
      attendanceCard = {
        id: 'attendance',
        title: 'Attendance',
        available: true,
        primaryValue: `${pct}% attendance rate`,
        secondaryDetail: `${sumAtt} attended out of ${sumExp} expected across ${withDenominator.length} record(s).`,
        caveat: 'Attendance check-ins measure participation, not unique beneficiaries.',
        evidenceRefs: withDenominator.slice(0, 4).map((m) => ({
          sourceRef: `Text Line ${m.lineNumber}`,
          excerpt: m.rawLine,
        })),
      };
    } else if (withExplicitPct.length > 0) {
      const avgPct = Number(
        (
          withExplicitPct.reduce((acc, m) => acc + (m.ratePercent ?? 0), 0) /
          withExplicitPct.length
        ).toFixed(1)
      );
      attendanceCard = {
        id: 'attendance',
        title: 'Attendance',
        available: true,
        primaryValue: `${avgPct}% reported attendance`,
        secondaryDetail: `Averaged across ${withExplicitPct.length} percentage report(s) in notes.`,
        evidenceRefs: withExplicitPct.slice(0, 4).map((m) => ({
          sourceRef: `Text Line ${m.lineNumber}`,
          excerpt: m.rawLine,
        })),
      };
    } else if (withRawCounts.length > 0) {
      const sumAtt = withRawCounts.reduce((acc, m) => acc + (m.attended ?? 0), 0);
      const avgAtt = Number((sumAtt / withRawCounts.length).toFixed(1));
      attendanceCard = {
        id: 'attendance',
        title: 'Attendance',
        available: true,
        primaryValue: `${sumAtt} total attendance check-ins`,
        secondaryDetail: `Average ${avgAtt} per update across ${withRawCounts.length} update(s). Percentage not calculated because expected/enrolled denominator per session is missing.`,
        evidenceRefs: withRawCounts.slice(0, 4).map((m) => ({
          sourceRef: `Text Line ${m.lineNumber}`,
          excerpt: m.rawLine,
        })),
      };
    } else {
      attendanceCard = {
        id: 'attendance',
        title: 'Attendance',
        available: false,
        primaryValue: NOT_ENOUGH_INFO,
        evidenceRefs: [],
      };
    }
  } else {
    attendanceCard = {
      id: 'attendance',
      title: 'Attendance',
      available: false,
      primaryValue: NOT_ENOUGH_INFO,
      evidenceRefs: [],
    };
  }

  // D. SESSIONS CONDUCTED
  let sessionsCard: MetricCardData;
  const csvConducted = csvSummary?.sessions.totalConducted ?? null;
  const csvPlanned = csvSummary?.sessions.totalPlanned ?? null;
  if (csvSummary && csvConducted !== null) {
    const s = csvSummary.sessions;
    sessionsCard = {
      id: 'sessions',
      title: 'Sessions Conducted',
      available: true,
      primaryValue: `${csvConducted} sessions`,
      secondaryDetail:
        csvPlanned !== null && csvPlanned > 0
          ? `${csvConducted} of ${csvPlanned} planned sessions (${Math.round((csvConducted / csvPlanned) * 100)}%).`
          : s.note,
      evidenceRefs: s.evidence.slice(0, 4),
    };
  } else if (textParsed.sessionMentions.length > 0) {
    const total = textParsed.sessionMentions.reduce((acc, m) => acc + m.sessionsConducted, 0);
    const plannedList = textParsed.sessionMentions.filter((m) => m.plannedSessions !== undefined);
    const totalPlanned = plannedList.reduce((acc, m) => acc + (m.plannedSessions ?? 0), 0);
    sessionsCard = {
      id: 'sessions',
      title: 'Sessions Conducted',
      available: true,
      primaryValue: `${total} sessions`,
      secondaryDetail:
        plannedList.length > 0 && totalPlanned > 0
          ? `${total} conducted vs ${totalPlanned} planned in reported updates.`
          : `Summed across ${textParsed.sessionMentions.length} session update(s) in notes.`,
      evidenceRefs: textParsed.sessionMentions.slice(0, 4).map((m) => ({
        sourceRef: `Text Line ${m.lineNumber}`,
        excerpt: m.rawLine,
      })),
    };
  } else {
    sessionsCard = {
      id: 'sessions',
      title: 'Sessions Conducted',
      available: false,
      primaryValue: NOT_ENOUGH_INFO,
      evidenceRefs: [],
    };
  }

  // ---------------------------------------------------------------------------
  // 3. Generate Honest, Evidence-Backed Key Insights
  // ---------------------------------------------------------------------------
  // INSIGHT A: Reach growth vs limited learning improvement / assessment blind spot
  if (csvSummary && csvSummary.learning.comparableScale && csvSummary.learning.matchedCount > 0) {
    const l = csvSummary.learning;
    const improvedPct =
      csvSummary.shape === 'learner_level' ? Math.round((l.improvedCount / l.matchedCount) * 100) : null;
    const totalReach = csvSummary.uniqueBeneficiaries;
    const coveragePct =
      totalReach && totalReach > 0 ? Math.round((l.matchedCount / totalReach) * 100) : null;
    const growthDelta =
      csvSummary.earliestPeriodReach && csvSummary.latestPeriodReach
        ? csvSummary.latestPeriodReach.reach - csvSummary.earliestPeriodReach.reach
        : growthMentions[0]?.previousValue !== undefined
          ? growthMentions[0].value - growthMentions[0].previousValue
          : null;

    const limitedProgress =
      (improvedPct !== null && improvedPct < 45) ||
      (l.avgBaseline !== null && l.avgFollowup !== null && l.avgFollowup - l.avgBaseline <= 0.5);

    if (limitedProgress) {
      const ev: EvidenceItem[] = [...l.evidence];
      if (growthMentions.length > 0) {
        ev.push({
          sourceRef: `Text Line ${growthMentions[0].lineNumber}`,
          excerpt: growthMentions[0].rawLine,
        });
      }
      if (csvSummary.earliestPeriodReach && csvSummary.latestPeriodReach && growthDelta) {
        ev.push({
          sourceRef: 'CSV Reach Comparison',
          excerpt: `Reach changed from ${csvSummary.earliestPeriodReach.reach} (${csvSummary.earliestPeriodReach.period}) to ${csvSummary.latestPeriodReach.reach} (${csvSummary.latestPeriodReach.period}).`,
        });
      }

      const unassessedCount = totalReach ? Math.max(0, totalReach - l.matchedCount) : 0;

      insights.push({
        id: 'insight-reach-vs-learning',
        title:
          growthDelta && growthDelta > 0
            ? 'Programme reach grew, while measured learning gains remained limited'
            : 'Measured learning gains remained limited among assessed learners',
        category: 'reach_vs_learning',
        whatWeObserved: `${
          growthDelta && growthDelta > 0 && csvSummary.earliestPeriodReach && csvSummary.latestPeriodReach
            ? `Unique reach increased from ${csvSummary.earliestPeriodReach.reach} to ${csvSummary.latestPeriodReach.reach}. `
            : growthDelta && growthDelta > 0 && growthMentions[0]?.previousValue !== undefined
              ? `Unique reach increased from ${growthMentions[0].previousValue} to ${growthMentions[0].value}. `
              : ''
        }Among the ${l.matchedCount} learner(s) with comparable baseline and follow-up assessments${
          coveragePct !== null ? ` (${coveragePct}% of ${totalReach} reached learners)` : ''
        }, ${
          improvedPct !== null
            ? `only ${l.improvedCount} (${improvedPct}%) improved while ${l.unchangedCount} stayed at the same level and ${l.declinedCount} declined`
            : `average scores shifted from ${l.avgBaseline} to ${l.avgFollowup}`
        }.${unassessedCount > 0 ? ` Additionally, ${unassessedCount} reached learner(s) could not be compared because baseline or follow-up records are missing.` : ''}`,
        supportingEvidence: ev.slice(0, 4),
        whyItMatters:
          'Expanding enrollment numbers can mask whether learners are actually building foundational skills. If attendance or instructional time is stretched thin as new learners join, learning progress may stall even when overall reach looks strong.',
        possibleExplanations: [
          'Newly enrolled learners or newer sites may not have received enough instructional hours before the follow-up check.',
          'Rapid expansion may have stretched facilitator capacity, books, or session time.',
          'Irregular attendance or seasonal disruptions (such as school exams or travel) may have reduced consistent reading practice.',
          ...(unassessedCount > 0
            ? [`Missing follow-up records for ${unassessedCount} learners could mean higher- or lower-progress learners are missing from the comparison.`]
            : []),
        ],
        whatToInvestigateNext: [
          'Review facilitation quality and book-to-learner ratios at clubs where most learners stayed at the same level.',
          'Compare attendance consistency of learners who improved versus those who did not.',
          ...(unassessedCount > 0
            ? [`Follow up on the ${unassessedCount} learners missing baseline or follow-up records to verify whether they dropped out or were simply absent on test day.`]
            : []),
        ],
      });
    } else {
      insights.push({
        id: 'insight-learning-progress',
        title: 'Comparable assessments show positive movement for assessed learners',
        category: 'reach_vs_learning',
        whatWeObserved: `Among ${l.matchedCount} learner(s) with both baseline and follow-up records${
          coveragePct !== null ? ` (${coveragePct}% of ${totalReach} total learners)` : ''
        }, ${
          improvedPct !== null
            ? `${l.improvedCount} (${improvedPct}%) improved, ${l.unchangedCount} stayed unchanged, and ${l.declinedCount} declined`
            : `average scores moved from ${l.avgBaseline} to ${l.avgFollowup}`
        }.`,
        supportingEvidence: l.evidence.slice(0, 4),
        whyItMatters:
          'Positive movement in matched records is encouraging, though it reflects only the subset of learners who completed both assessments.',
        possibleExplanations: [
          'Consistent session delivery and regular attendance may be supporting skill gains among assessed learners.',
          ...(coveragePct !== null && coveragePct < 80
            ? ['Because not all learners were assessed twice, higher-attending learners may be over-represented in the follow-up group.']
            : []),
        ],
        whatToInvestigateNext: [
          'Check whether learners who were not assessed at follow-up have different attendance patterns or barriers.',
          'Identify which instructional practices worked best for the learners who improved most.',
        ],
      });
    }
  }

  // INSIGHT B: Site / Club Disparities (when 2+ sites have comparable data)
  if (csvSummary && csvSummary.siteSummaries.length >= 2) {
    const sitesWithAtt = csvSummary.siteSummaries.filter((s) => s.attendanceRatePct !== null);
    if (sitesWithAtt.length >= 2) {
      const sorted = [...sitesWithAtt].sort(
        (a, b) => (b.attendanceRatePct ?? 0) - (a.attendanceRatePct ?? 0)
      );
      const top = sorted[0];
      const bottom = sorted[sorted.length - 1];
      const gap = Number(((top.attendanceRatePct ?? 0) - (bottom.attendanceRatePct ?? 0)).toFixed(1));
      if (gap >= 12) {
        insights.push({
          id: 'insight-site-att-disparity',
          title: `Large attendance gap across sites (${top.site} at ${top.attendanceRatePct}% vs ${bottom.site} at ${bottom.attendanceRatePct}%)`,
          category: 'site_disparity',
          whatWeObserved: `Attendance differs by ${gap} percentage points between ${top.site} (${top.attendanceRatePct}% across ${top.attendanceCheckins}/${top.expectedCheckins} check-ins) and ${bottom.site} (${bottom.attendanceRatePct}% across ${bottom.attendanceCheckins}/${bottom.expectedCheckins} check-ins).`,
          supportingEvidence: sorted.map((s) => ({
            sourceRef: `CSV (${s.site})`,
            excerpt: `${s.site}: ${s.attendanceRatePct}% attendance (${s.attendanceCheckins}/${s.expectedCheckins} check-ins)${s.sessionsConducted ? `, ${s.sessionsConducted} sessions` : ''}.`,
          })),
          whyItMatters:
            'Programme-wide averages hide wide local differences. A site struggling with attendance may face local scheduling, transport, or facilitation barriers.',
          possibleExplanations: [
            `Local timing conflicts (school hours, exams, or household chores) may affect ${bottom.site} more severely.`,
            'Differences in facilitator consistency, learning materials, or community outreach could contribute to turnout gaps.',
          ],
          whatToInvestigateNext: [
            `Speak with field facilitators at ${bottom.site} to learn what barriers are keeping learners away.`,
            `Check what practices at ${top.site} could be adapted to support ${bottom.site}.`,
          ],
        });
      }
    }

    const sitesWithAssess = csvSummary.siteSummaries.filter((s) => s.matchedAssessments >= 3);
    if (sitesWithAssess.length >= 2) {
      const sortedRates = [...sitesWithAssess]
        .map((s) => ({
          ...s,
          improvePct: Math.round((s.improvedCount / s.matchedAssessments) * 100),
        }))
        .sort((a, b) => b.improvePct - a.improvePct);
      const best = sortedRates[0];
      const lowest = sortedRates[sortedRates.length - 1];
      if (best.improvePct - lowest.improvePct >= 15) {
        insights.push({
          id: 'insight-site-learning-disparity',
          title: `Learning improvement varies sharply by site (${best.site} ${best.improvePct}% vs ${lowest.site} ${lowest.improvePct}%)`,
          category: 'site_disparity',
          whatWeObserved: `Among matched learners, ${best.improvedCount} of ${best.matchedAssessments} (${best.improvePct}%) improved at ${best.site}, compared with ${lowest.improvedCount} of ${lowest.matchedAssessments} (${lowest.improvePct}%) at ${lowest.site}.`,
          supportingEvidence: sortedRates.map((s) => ({
            sourceRef: `CSV (${s.site})`,
            excerpt: `${s.site}: ${s.improvedCount}/${s.matchedAssessments} improved (${s.improvePct}%), ${s.missingAssessmentCount} missing assessment pair(s).`,
          })),
          whyItMatters:
            'Even within the same programme model, site-level differences suggest that delivery conditions or learner starting levels are not uniform.',
          possibleExplanations: [
            `${lowest.site} may have experienced fewer completed sessions, material shortages, or higher learner absences.`,
            'Assessment administration may have varied slightly between facilitators across sites.',
          ],
          whatToInvestigateNext: [
            `Observe a reading session at both ${best.site} and ${lowest.site} to compare teaching routines and group sizes.`,
            `Verify whether assessment scoring instructions were applied consistently across sites.`,
          ],
        });
      }
    }
  }

  // INSIGHT C: Conflicting Figures across records
  if (conflicts.length > 0) {
    insights.push({
      id: 'insight-conflicting-figures',
      title: 'Conflicting beneficiary numbers appear across programme records',
      category: 'conflicting_figures',
      whatWeObserved: conflicts
        .map(
          (c) =>
            `For ${c.scope}, ${c.aLabel} reports ${c.aValue} while ${c.bLabel} reports ${c.bValue}.`
        )
        .join(' '),
      supportingEvidence: conflicts.flatMap((c) => [c.aEvidence, c.bEvidence]).slice(0, 6),
      whyItMatters:
        'When WhatsApp updates and formal registers disagree, programme managers cannot tell whether enrollment actually changed, dropped out, or was miscounted. Combining conflicting numbers silently creates false confidence.',
      possibleExplanations: [
        'One source may count all learners who ever attended once, while the other counts only actively enrolled learners.',
        'One update may be outdated or include informal walk-in visitors not entered into the attendance register.',
      ],
      whatToInvestigateNext: [
        'Compare the physical/digital enrollment register against the coordinator update for each conflicting site.',
        'Agree on a single team definition for "active enrolled beneficiary" vs "walk-in visitor".',
      ],
    });
  }

  // INSIGHT D: Missing Assessments / Missing Denominators preventing outcome conclusions
  if (!learningCard.available && (reachCard.available || attendanceCard.available || sessionsCard.available)) {
    const evidenceForGap: EvidenceItem[] = [];
    if (reachCard.evidenceRefs[0]) evidenceForGap.push(reachCard.evidenceRefs[0]);
    if (attendanceCard.evidenceRefs[0]) evidenceForGap.push(attendanceCard.evidenceRefs[0]);
    if (sessionsCard.evidenceRefs[0]) evidenceForGap.push(sessionsCard.evidenceRefs[0]);

    insights.push({
      id: 'insight-activity-without-outcomes',
      title: 'Activity and attendance are tracked, but learning outcomes cannot yet be evaluated',
      category: 'assessment_coverage',
      whatWeObserved: `${
        csvSummary?.learning.hasBaseline
          ? 'Baseline assessments were recorded, but comparable follow-up assessments are missing.'
          : csvSummary?.learning.hasFollowup
            ? 'Follow-up scores were recorded, but baseline assessments are missing for comparison.'
            : 'No comparable baseline and follow-up learning assessments were found in the supplied data.'
      } Meanwhile, operational tracking covers ${[
        reachCard.available ? 'reach' : null,
        attendanceCard.available ? 'attendance' : null,
        sessionsCard.available ? 'sessions' : null,
      ]
        .filter(Boolean)
        .join(', ')}.`,
      supportingEvidence: evidenceForGap.slice(0, 4),
      whyItMatters:
        'Tracking sessions and attendance confirms that activities happened, but without comparable before-and-after assessments, the team cannot tell whether participants are gaining skills.',
      possibleExplanations: [
        'Follow-up testing may not have happened yet, or assessment sheets may still be sitting with field coordinators.',
        'Learners may be assessed informally without recording standardized baseline and follow-up scores.',
      ],
      whatToInvestigateNext: [
        'Schedule a simple matched baseline/follow-up check using consistent learner IDs so progress can be tracked over time.',
        'Collect any pending paper assessment sheets from field teams before the next review meeting.',
      ],
    });
  }

  // INSIGHT E: Attendance-only records without enrollment denominator
  if (attendanceCard.available && !reachCard.available) {
    insights.push({
      id: 'insight-attendance-without-reach',
      title: 'Attendance headcounts are logged, but unique beneficiaries remain unknown',
      category: 'attendance_gap',
      whatWeObserved: `The records capture ${attendanceCard.primaryValue}${sessionsCard.available ? ` across ${sessionsCard.primaryValue}` : ''}, but do not identify unique enrolled learners or an enrollment denominator.`,
      supportingEvidence: attendanceCard.evidenceRefs.slice(0, 4),
      whyItMatters:
        'Summing attendance across sessions counts the same learner multiple times. Without unique beneficiary counts, it is impossible to tell whether 100 check-ins came from 50 regular learners or 20 learners attending 5 times.',
      possibleExplanations: [
        'Field registers may record daily headcounts rather than individual learner names or IDs.',
        'Enrollment lists may be kept in a separate file that was not included in this upload.',
      ],
      whatToInvestigateNext: [
        'Attach or paste the club enrollment register alongside daily attendance totals.',
        'Track unique learner IDs at least monthly so retention and dropout can be separated from daily turnout.',
      ],
    });
  }

  // INSIGHT F: Qualitative field barriers (exams, migration, book shortages, volunteer absences)
  const absenceNotes = textParsed.qualitativeNotes.filter(
    (n) => n.theme === 'absence_reason' || n.theme === 'dropout_risk'
  );
  const opsNotes = textParsed.qualitativeNotes.filter((n) => n.theme === 'operational_gap');
  const barrierNotes = textParsed.qualitativeNotes.filter((n) => n.theme === 'learning_barrier');

  if (absenceNotes.length > 0 || opsNotes.length > 0 || barrierNotes.length > 0) {
    const combined = [...absenceNotes, ...opsNotes, ...barrierNotes];
    insights.push({
      id: 'insight-field-barriers',
      title: 'Field notes highlight practical barriers to attendance and reading practice',
      category: 'qualitative_pattern',
      whatWeObserved: `Field notes mention ${[
        absenceNotes.length > 0 ? `${absenceNotes.length} attendance/dropout factor(s)` : null,
        opsNotes.length > 0 ? `${opsNotes.length} operational constraint(s)` : null,
        barrierNotes.length > 0 ? `${barrierNotes.length} learning difficulty note(s)` : null,
      ]
        .filter(Boolean)
        .join(' and ')} alongside the numeric records.`,
      supportingEvidence: combined.slice(0, 4).map((n) => ({
        sourceRef: `Text Line ${n.lineNumber}`,
        excerpt: n.rawLine,
      })),
      whyItMatters:
        'Qualitative field updates often explain why numbers dipped or stalled, helping managers respond with practical support instead of guessing from spreadsheets alone.',
      possibleExplanations: [
        'Seasonal factors (exams, travel/migration, monsoon) may temporarily reduce attendance without indicating permanent dropout.',
        'Material shortages or facilitator absences can interrupt continuity even when sessions are officially counted.',
      ],
      whatToInvestigateNext: [
        'Check which specific sites were affected by material shortages or scheduling clashes and restock or adjust timings.',
        'Follow up individually with learners who missed consecutive sessions to separate temporary absences from dropouts.',
      ],
    });
  }

  // INSIGHT G: Sessions shortfall (planned vs conducted)
  if (
    csvSummary?.sessions.totalConducted !== null &&
    csvSummary?.sessions.totalConducted !== undefined &&
    csvSummary?.sessions.totalPlanned !== null &&
    csvSummary?.sessions.totalPlanned !== undefined &&
    csvSummary.sessions.totalConducted < csvSummary.sessions.totalPlanned
  ) {
    const gap = csvSummary.sessions.totalPlanned - csvSummary.sessions.totalConducted;
    const pct = Math.round((csvSummary.sessions.totalConducted / csvSummary.sessions.totalPlanned) * 100);
    if (pct < 90) {
      insights.push({
        id: 'insight-session-shortfall',
        title: `Fewer sessions were conducted than planned (${csvSummary.sessions.totalConducted} of ${csvSummary.sessions.totalPlanned}, ${pct}%)`,
        category: 'session_delivery',
        whatWeObserved: `Across recorded sites, ${csvSummary.sessions.totalConducted} sessions were conducted against ${csvSummary.sessions.totalPlanned} planned sessions (${gap} fewer than planned).`,
        supportingEvidence: csvSummary.sessions.evidence.slice(0, 4),
        whyItMatters:
          'Missed sessions directly reduce total contact time with learners, which can limit progress even when enrollment targets are met.',
        possibleExplanations: [
          'Public holidays, school closures, or facilitator unavailability may have led to cancelled sessions.',
          'Some conducted sessions may not have been logged in the reporting sheet.',
        ],
        whatToInvestigateNext: [
          'Confirm which sites accounted for the missed sessions and whether sessions were cancelled or simply unrecorded.',
          'Review backup facilitator coverage for upcoming months.',
        ],
      });
    }
  }

  // ---------------------------------------------------------------------------
  // 4. Generate Practical "Questions Worth Asking" tied directly to findings
  // ---------------------------------------------------------------------------
  if (conflicts.length > 0) {
    questions.push(
      `Why do our records disagree for ${conflicts[0].scope} (${conflicts[0].aValue} vs ${conflicts[0].bValue}), and which source reflects actively enrolled learners?`
    );
  }
  if (
    insights.some((i) => i.category === 'reach_vs_learning') &&
    csvSummary?.learning.matchedCount
  ) {
    questions.push(
      'What happened inside sessions for the learners whose reading levels stayed the same, and did they attend frequently enough to benefit?'
    );
  }
  if (csvSummary && csvSummary.learning.baselineOnlyCount + csvSummary.learning.followupOnlyCount + csvSummary.learning.missingBothCount > 0) {
    questions.push(
      'Are the learners missing follow-up assessments still attending the programme, or did they leave without being flagged as dropouts?'
    );
  }
  if (!learningCard.available) {
    questions.push(
      'What simple, consistent baseline and follow-up assessment can field teams record for every learner so we know if sessions are improving learning?'
    );
  }
  if (csvSummary && csvSummary.siteSummaries.length >= 2) {
    const sitesMissingAssess = csvSummary.siteSummaries.filter((s) => s.matchedAssessments === 0);
    if (sitesMissingAssess.length > 0) {
      questions.push(
        `Why do ${sitesMissingAssess.map((s) => s.site).join(', ')} have zero matched baseline/follow-up assessments compared with other clubs?`
      );
    }
  }
  if (absenceNotes.length > 0) {
    questions.push(
      'Could session timings or catch-up activities be adjusted around school exams and family travel periods mentioned in field notes?'
    );
  }
  if (opsNotes.length > 0) {
    questions.push(
      'Which sites currently lack reading books or volunteer cover, and how quickly can materials be redistributed?'
    );
  }
  if (!reachCard.available && attendanceCard.available) {
    questions.push(
      'How can we start recording unique learner IDs alongside daily headcounts so we do not confuse repeat attendance with total reach?'
    );
  }
  if (questions.length === 0) {
    questions.push(
      'Which parts of these records were hardest for field teams to collect accurately, and what needs verification before the next monthly review?'
    );
  }

  // ---------------------------------------------------------------------------
  // 5. Honest Programme Summary
  // ---------------------------------------------------------------------------
  const summaryParts: string[] = [];
  if (csvParsed) {
    summaryParts.push(`Analysed ${csvParsed.rowCount} CSV row(s) from "${payload.csvFileName ?? 'CSV file'}"`);
  }
  if (textParsed.lines.length > 0) {
    summaryParts.push(`Analysed ${textParsed.lines.length} line(s) of pasted programme notes`);
  }
  const availableMetrics = [reachCard, learningCard, attendanceCard, sessionsCard]
    .filter((m) => m.available)
    .map((m) => m.title);
  const unavailableMetrics = [reachCard, learningCard, attendanceCard, sessionsCard]
    .filter((m) => !m.available)
    .map((m) => m.title);

  const programmeSummary = `${summaryParts.join(' and ')}. Data supports ${
    availableMetrics.length > 0 ? availableMetrics.join(', ') : 'none of the four core metrics'
  }${
    unavailableMetrics.length > 0
      ? `; ${unavailableMetrics.join(', ')} could not be reliably determined from the provided records`
      : ''
  }.`;

  return {
    status: 'success',
    analysisDate: formatAnalysisDate(now),
    source: payload.source,
    sampleLabel: payload.sampleLabel,
    analysisMethodLabel: 'Rule-based analysis – not AI-generated',
    programmeSummary,
    metrics: {
      reach: reachCard,
      learningOutcomes: learningCard,
      attendance: attendanceCard,
      sessionsConducted: sessionsCard,
    },
    insights,
    dataQuality,
    questionsWorthAsking: questions,
    originalInput,
  };
}
