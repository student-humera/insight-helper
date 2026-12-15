import { describe, expect, it } from 'vitest';
import { analyseProgrammeData } from './analyseProgrammeData';
import { parseCsvContent, validateUploadedFileMeta } from './csvParser';
import { getHopeReadingClubsSamplePayload } from '../data/sampleData';

const NOT_ENOUGH_INFO = 'Not enough information to determine this.';

describe('Insight Helper analysis engine', () => {
  it('1. Analyses the Hope Reading Clubs - Pune sample data honestly via the shared engine', () => {
    const sample = getHopeReadingClubsSamplePayload();
    const result = analyseProgrammeData(sample, new Date('2026-12-15T14:30:00Z'));

    expect(result.status).toBe('success');
    expect(result.source).toBe('sample');
    expect(result.analysisMethodLabel).toBe('Rule-based analysis – not AI-generated');

    // Reach: 48 unique learners, NOT inflated by session attendance check-ins
    expect(result.metrics.reach.available).toBe(true);
    expect(result.metrics.reach.primaryValue).toBe('48 unique beneficiaries');
    expect(result.metrics.reach.secondaryDetail).toContain('32 to 48');

    // Sessions: deduplicated across clubs (18 + 16 + 12 + 6 = 52)
    expect(result.metrics.sessionsConducted.available).toBe(true);
    expect(result.metrics.sessionsConducted.primaryValue).toBe('52 sessions');

    // Learning Outcomes: 28 matched out of 48, 7 improved (25%)
    expect(result.metrics.learningOutcomes.available).toBe(true);
    expect(result.metrics.learningOutcomes.primaryValue).toBe('7 of 28 improved (25%)');

    // Key insights include reach vs limited learning, site disparity, and conflicting figures
    const categories = result.insights.map((i) => i.category);
    expect(categories).toContain('reach_vs_learning');
    expect(categories).toContain('conflicting_figures');

    // Data quality flags missing assessments, missing attendance, and Kothrud conflict (10 vs 15)
    const dqTitles = result.dataQuality.map((d) => d.title).join(' | ');
    expect(dqTitles).toContain('20 learner(s) lack comparable baseline and follow-up assessments');
    expect(dqTitles).toContain('Conflicting beneficiary count for Kothrud: 10 vs 15');
  });

  it('2. Handles incomplete programme data without treating missing cells as zero', () => {
    const csv = [
      'student_id,club,sessions_attended,total_sessions,baseline_score,followup_score',
      'S1,Center A,8,10,2,3',
      'S2,Center A,,10,2,',
      'S3,Center A,N/A,10,-,pending',
      'S4,Center A,9,10,3,',
    ].join('\n');

    const result = analyseProgrammeData({
      textInput: '',
      csvFileName: 'incomplete.csv',
      csvContent: csv,
      source: 'user',
    });

    expect(result.status).toBe('success');
    expect(result.metrics.reach.primaryValue).toBe('4 unique beneficiaries');
    // Only S1 (8/10) and S4 (9/10) have valid attendance -> 17/20 = 85%, NOT depressed by treating S2/S3 as 0!
    expect(result.metrics.attendance.primaryValue).toBe('85% attendance rate');
    // Only S1 has matched baseline & follow-up
    expect(result.metrics.learningOutcomes.primaryValue).toBe('1 of 1 improved (100%)');
    expect(result.metrics.learningOutcomes.caveat).toContain('3 learner(s) lack comparable');
    expect(result.dataQuality.some((d) => d.issueType === 'missing_info')).toBe(true);
    expect(result.dataQuality.some((d) => d.issueType === 'missing_assessment')).toBe(true);
  });

  it('3. Handles attendance-only records without confusing attendance with unique reach or inventing percentages', () => {
    const text = [
      '10 Oct - Ward 4 session: 24 children attended, 2 sessions held.',
      '17 Oct - Ward 4 session: 19 children attended, 2 sessions held.',
      '24 Oct - Ward 4 session: 27 children attended, 2 sessions held.',
    ].join('\n');

    const result = analyseProgrammeData({
      textInput: text,
      csvFileName: null,
      csvContent: null,
      source: 'user',
    });

    expect(result.status).toBe('success');
    // Must NOT treat 24+19+27=70 attendance check-ins as unique reach!
    expect(result.metrics.reach.available).toBe(false);
    expect(result.metrics.reach.primaryValue).toBe(NOT_ENOUGH_INFO);
    // Attendance shows raw check-ins without inventing a percentage
    expect(result.metrics.attendance.available).toBe(true);
    expect(result.metrics.attendance.primaryValue).toBe('70 total attendance check-ins');
    expect(result.metrics.attendance.primaryValue).not.toContain('%');
    // Sessions
    expect(result.metrics.sessionsConducted.primaryValue).toBe('6 sessions');
    // Learning outcomes unavailable
    expect(result.metrics.learningOutcomes.available).toBe(false);
    expect(result.metrics.learningOutcomes.primaryValue).toBe(NOT_ENOUGH_INFO);
    expect(result.insights.some((i) => i.category === 'attendance_gap')).toBe(true);
  });

  it('4. Refuses to compute learning outcomes when baseline exists without follow-up', () => {
    const csv = [
      'student_id,center,sessions_attended,total_sessions,baseline_score,followup_score',
      'L1,North Hub,10,12,2,',
      'L2,North Hub,11,12,3,',
      'L3,North Hub,9,12,1,',
    ].join('\n');

    const result = analyseProgrammeData({
      textInput: 'Baseline reading test done for North Hub in October.',
      csvFileName: 'baseline-only.csv',
      csvContent: csv,
      source: 'user',
    });

    expect(result.metrics.learningOutcomes.available).toBe(false);
    expect(result.metrics.learningOutcomes.primaryValue).toBe(NOT_ENOUGH_INFO);
    expect(result.metrics.learningOutcomes.secondaryDetail).toContain('follow-up assessment data is missing');
    expect(result.dataQuality.some((d) => d.issueType === 'missing_assessment')).toBe(true);
  });

  it('5. Surfaces conflicting beneficiary numbers instead of silently combining them', () => {
    const text = [
      'WhatsApp from Ravi: Green Park club has 45 enrolled children.',
      'Meeting notes: Green Park club enrollment register shows 31 enrolled children.',
    ].join('\n');

    const result = analyseProgrammeData({
      textInput: text,
      csvFileName: null,
      csvContent: null,
      source: 'user',
    });

    expect(result.metrics.reach.primaryValue).toContain('Conflicting figures');
    expect(result.dataQuality.some((d) => d.issueType === 'inconsistent_figures')).toBe(true);
    expect(result.insights.some((i) => i.category === 'conflicting_figures')).toBe(true);
  });

  it('6. Returns an honest no_insights state for non-programme text without inventing numbers', () => {
    const result = analyseProgrammeData({
      textInput: 'Hello everyone, our weekly team catch-up has been moved to Thursday at 3 PM.',
      csvFileName: null,
      csvContent: null,
      source: 'user',
    });

    expect(result.status).toBe('no_insights');
    expect(result.metrics.reach.primaryValue).toBe(NOT_ENOUGH_INFO);
    expect(result.metrics.learningOutcomes.primaryValue).toBe(NOT_ENOUGH_INFO);
    expect(result.metrics.attendance.primaryValue).toBe(NOT_ENOUGH_INFO);
    expect(result.metrics.sessionsConducted.primaryValue).toBe(NOT_ENOUGH_INFO);
    expect(result.insights).toHaveLength(0);
  });

  it('7. Rejects Excel (.xlsx) and invalid CSV files with clear messages', () => {
    const xlsxError = validateUploadedFileMeta('report-q3.xlsx', 12000);
    expect(xlsxError).toContain('Excel (.xlsx/.xls) is not supported');

    const emptyError = validateUploadedFileMeta('empty.csv', 0);
    expect(emptyError).toContain('empty');

    const singleCol = parseCsvContent('just one column\nrow1\nrow2', 'bad.csv');
    expect(singleCol.error).toContain('comma-separated columns');

    const unclosedQuote = parseCsvContent('a,b\n"unclosed,2', 'broken.csv');
    expect(unclosedQuote.error).toContain('unclosed quotation mark');

    const binaryCsv = parseCsvContent('PK\x03\x04\x00binarycontent', 'fake.csv');
    expect(binaryCsv.error).toContain('binary');
  });

  it('8. Produces genuinely different metrics and insights for different datasets', () => {
    const strongCsv = [
      'student_id,club,sessions_attended,total_sessions,baseline_score,followup_score',
      'A1,East Club,19,20,1,4',
      'A2,East Club,18,20,2,4',
      'A3,East Club,20,20,1,3',
      'A4,East Club,19,20,2,4',
    ].join('\n');

    const strongResult = analyseProgrammeData({
      textInput: '',
      csvFileName: 'strong.csv',
      csvContent: strongCsv,
      source: 'user',
    });

    const weakCsv = [
      'student_id,club,sessions_attended,total_sessions,baseline_score,followup_score',
      'B1,West Club,6,20,2,2',
      'B2,West Club,5,20,2,1',
      'B3,West Club,7,20,3,3',
      'B4,West Club,6,20,1,1',
    ].join('\n');

    const weakResult = analyseProgrammeData({
      textInput: '',
      csvFileName: 'weak.csv',
      csvContent: weakCsv,
      source: 'user',
    });

    expect(strongResult.metrics.learningOutcomes.primaryValue).toBe('4 of 4 improved (100%)');
    expect(weakResult.metrics.learningOutcomes.primaryValue).toBe('0 of 4 improved (0%)');
    expect(strongResult.metrics.attendance.primaryValue).toBe('95% attendance rate');
    expect(weakResult.metrics.attendance.primaryValue).toBe('30% attendance rate');
    expect(strongResult.insights[0].title).not.toBe(weakResult.insights[0].title);
  });
});
