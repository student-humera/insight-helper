import type { RawInputPayload } from '../types/programme';

export const SAMPLE_PROGRAMME_TITLE = 'Hope Reading Clubs – Pune (After-school reading programme)';

export const SAMPLE_FIELD_NOTES = `[14/10/2026, 6:15 pm] Priya (Coordinator): October start update — 32 unique children enrolled across Shivaji Nagar, Yerwada and Kothrud clubs. Baseline reading check completed for most Oct learners.
[02/11/2026, 5:40 pm] Ramesh (Yerwada): Many children missed sessions this week due to school unit exams and Diwali family travel.
[18/11/2026, 4:20 pm] Asha (Kothrud): Kothrud club had no Grade 2-3 storybooks for 2 weeks because delivery was delayed. 2 weeks of attendance register pages are missing.
[29/11/2026, 7:05 pm] Asha (Kothrud): Kothrud club now has 15 enrolled children (including siblings who drop in after school).
[05/12/2026, 6:30 pm] Priya (Coordinator): Program reach increased from 32 to 48 children across 4 clubs after launching Hadapsar club in late November.
[12/12/2026, 5:50 pm] Meera (Hadapsar): Hadapsar started late so no baseline reading test was taken yet; follow-up testing is still pending.
[14/12/2026, 7:15 pm] Monthly Review Meeting Notes: December follow-up check shows limited improvement in reading scores across older clubs; several Oct learners were absent on test day and were not tested.`;

export const SAMPLE_CSV_FILENAME = 'hope-reading-clubs-pune-oct-dec.csv';

export const SAMPLE_CSV_CONTENT = `student_id,club,joined_month,sessions_attended,total_sessions,baseline_score,followup_score,baseline_level,followup_level,notes
HRC-001,Shivaji Nagar,Oct,16,18,2,3,Letter,Word,Attended regularly
HRC-002,Shivaji Nagar,Oct,15,18,1,2,Letter,Word,Improved sight words
HRC-003,Shivaji Nagar,Oct,14,18,3,3,Word,Word,Stayed at word level
HRC-004,Shivaji Nagar,Oct,16,18,2,2,Letter,Letter,Needs phonics practice
HRC-005,Shivaji Nagar,Oct,15,18,3,4,Word,Paragraph,Moved to paragraph
HRC-006,Shivaji Nagar,Oct,13,18,2,2,Letter,Letter,Missed 5 sessions
HRC-007,Shivaji Nagar,Oct,17,18,1,2,Non-reader,Letter,Slow steady progress
HRC-008,Shivaji Nagar,Oct,14,18,2,2,Letter,Letter,
HRC-009,Shivaji Nagar,Oct,15,18,3,3,Word,Word,
HRC-010,Shivaji Nagar,Oct,13,18,2,1,Letter,Letter,Struggled with fluency
HRC-011,Shivaji Nagar,Oct,16,18,2,2,Letter,Letter,
HRC-012,Shivaji Nagar,Oct,14,18,3,3,Word,Word,
HRC-013,Shivaji Nagar,Nov,11,18,2,,Letter,,Absent on Dec test day
HRC-014,Shivaji Nagar,Nov,10,18,1,,Non-reader,,Not tested at follow-up
HRC-015,Yerwada,Oct,11,16,2,2,Letter,Letter,Missed Nov exam week
HRC-016,Yerwada,Oct,10,16,1,2,Non-reader,Letter,Improved letter recognition
HRC-017,Yerwada,Oct,9,16,2,2,Letter,Letter,Irregular attendance
HRC-018,Yerwada,Oct,12,16,3,3,Word,Word,
HRC-019,Yerwada,Oct,8,16,2,1,Letter,Letter,Missed 2 weeks for travel
HRC-020,Yerwada,Oct,11,16,2,2,Letter,Letter,
HRC-021,Yerwada,Oct,10,16,3,4,Word,Paragraph,Consistent effort
HRC-022,Yerwada,Oct,9,16,2,2,Letter,Letter,
HRC-023,Yerwada,Oct,7,16,2,1,Letter,Letter,Dropped in Nov attendance
HRC-024,Yerwada,Oct,11,16,1,1,Non-reader,Non-reader,
HRC-025,Yerwada,Oct,8,16,2,,Letter,,Missed Dec follow-up
HRC-026,Yerwada,Oct,6,16,1,,Non-reader,,Family travel in Dec
HRC-027,Yerwada,Nov,7,16,2,,Letter,,Not tested in Dec
HRC-028,Yerwada,Nov,6,16,,,missing,,Joined late; no baseline
HRC-029,Kothrud,Oct,7,12,2,2,Letter,Letter,Book shortage in Nov
HRC-030,Kothrud,Oct,6,12,1,1,Non-reader,Non-reader,
HRC-031,Kothrud,Oct,8,12,2,3,Letter,Word,Good response to story cards
HRC-032,Kothrud,Oct,5,12,2,2,Letter,Letter,
HRC-033,Kothrud,Oct,6,12,3,2,Word,Word,Missed 2 weeks
HRC-034,Kothrud,Oct,7,12,1,1,Non-reader,Non-reader,
HRC-035,Kothrud,Oct,,12,2,,Letter,,Attendance log missing 2 weeks
HRC-036,Kothrud,Oct,,12,2,,Letter,,Attendance log missing 2 weeks
HRC-037,Kothrud,Nov,5,12,1,,Non-reader,,Not tested at follow-up
HRC-038,Kothrud,Nov,4,12,,,pending,,Joined late
HRC-039,Hadapsar,Nov,5,6,,,pending,,New club; no baseline taken
HRC-040,Hadapsar,Nov,4,6,,,pending,,New club; no baseline taken
HRC-041,Hadapsar,Nov,5,6,,,pending,,
HRC-042,Hadapsar,Nov,3,6,,,pending,,
HRC-043,Hadapsar,Dec,4,6,,,pending,,
HRC-044,Hadapsar,Dec,4,6,,,pending,,
HRC-045,Hadapsar,Dec,5,6,,,pending,,
HRC-046,Hadapsar,Dec,3,6,,,pending,,
HRC-047,Hadapsar,Dec,4,6,,,pending,,
HRC-048,Hadapsar,Dec,3,6,,,pending,,`;

export function getHopeReadingClubsSamplePayload(): RawInputPayload {
  return {
    textInput: SAMPLE_FIELD_NOTES,
    csvFileName: SAMPLE_CSV_FILENAME,
    csvContent: SAMPLE_CSV_CONTENT,
    source: 'sample',
    sampleLabel: SAMPLE_PROGRAMME_TITLE,
  };
}
