export interface TextReachMention {
  value: number;
  previousValue?: number;
  kind: 'enrolled' | 'reach_growth';
  site?: string;
  period?: string;
  lineNumber: number;
  rawLine: string;
}

export interface TextAttendanceMention {
  attended?: number;
  expected?: number;
  ratePercent?: number;
  site?: string;
  period?: string;
  lineNumber: number;
  rawLine: string;
}

export interface TextSessionMention {
  sessionsConducted: number;
  plannedSessions?: number;
  site?: string;
  period?: string;
  lineNumber: number;
  rawLine: string;
}

export interface TextAssessmentMention {
  phase: 'baseline' | 'followup' | 'comparison' | 'general';
  testedCount?: number;
  improvedCount?: number;
  unchangedCount?: number;
  declinedCount?: number;
  avgScore?: number;
  maxScore?: number;
  summaryText: string;
  site?: string;
  period?: string;
  lineNumber: number;
  rawLine: string;
}

export interface TextQualitativeNote {
  theme:
    | 'absence_reason'
    | 'dropout_risk'
    | 'operational_gap'
    | 'data_gap'
    | 'conflict_signal'
    | 'learning_barrier';
  description: string;
  site?: string;
  period?: string;
  lineNumber: number;
  rawLine: string;
}

export interface ParsedTextResult {
  lines: { lineNumber: number; text: string }[];
  reachMentions: TextReachMention[];
  attendanceMentions: TextAttendanceMention[];
  sessionMentions: TextSessionMention[];
  assessmentMentions: TextAssessmentMention[];
  qualitativeNotes: TextQualitativeNote[];
  detectedSites: string[];
  detectedPeriods: string[];
}

const MONTH_PATTERN =
  /\b(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)(?:\s+\d{4})?\b/i;

const WHATSAPP_PREFIX_RE =
  /^(?:\[\d{1,2}[/-]\d{1,2}[/-]\d{2,4},?\s+\d{1,2}:\d{2}(?:\s?[ap]m)?\]|\d{1,2}[/-]\d{1,2}[/-]\d{2,4},?\s+\d{1,2}:\d{2}(?:\s?[ap]m)?\s*[-–])\s*([^:]{1,40}):\s*/i;

function stripWhatsappPrefix(line: string): string {
  return line.replace(WHATSAPP_PREFIX_RE, '').trim();
}

function extractPeriod(line: string): string | undefined {
  const monthMatch = line.match(MONTH_PATTERN);
  if (monthMatch) return monthMatch[0];
  const weekMatch = line.match(/\b(week\s*\d+|q[1-4](?:\s+\d{4})?)\b/i);
  if (weekMatch) return weekMatch[0];
  const isoDate = line.match(/\b\d{4}-\d{2}-\d{2}\b/);
  if (isoDate) return isoDate[0];
  return undefined;
}

function extractSite(line: string, knownSites: string[]): string | undefined {
  const lower = line.toLowerCase();
  for (const site of knownSites) {
    if (site && lower.includes(site.toLowerCase())) {
      return site;
    }
  }

  // e.g. "Shivaji Nagar club", "Yerwada center", "Kothrud centre", "Hadapsar site"
  const namedClubMatch = line.match(
    /\b([A-Z][a-zA-Z]+(?:\s+[A-Z][a-zA-Z]+){0,2})\s+(?:club|cent(?:er|re)|school|site|branch|hub|ward|cluster)\b/
  );
  if (namedClubMatch) {
    const candidate = namedClubMatch[1].trim();
    if (!/^(Reading|After|Monthly|Weekly|Total|All|New|Old|The|Each|Every)$/i.test(candidate)) {
      return candidate;
    }
  }

  // e.g. "Center: Yerwada" or "Update from Kothrud:"
  const prefixSiteMatch = line.match(
    /(?:center|centre|club|site|location|from)\s*[:\-]?\s*([A-Z][a-zA-Z]+(?:\s+[A-Z][a-zA-Z]+)?)/
  );
  if (prefixSiteMatch) {
    const candidate = prefixSiteMatch[1].trim();
    if (!/^(Asha|Priya|Ramesh|Coordinator|Manager|Team|Field|Meeting|Update|Note|Report|Today|Oct|Nov|Dec)$/i.test(candidate)) {
      return candidate;
    }
  }

  return undefined;
}

export function parseProgrammeText(rawText: string, knownSites: string[] = []): ParsedTextResult {
  const rawLines = rawText.split(/\r?\n/);
  const lines: { lineNumber: number; text: string }[] = [];
  const reachMentions: TextReachMention[] = [];
  const attendanceMentions: TextAttendanceMention[] = [];
  const sessionMentions: TextSessionMention[] = [];
  const assessmentMentions: TextAssessmentMention[] = [];
  const qualitativeNotes: TextQualitativeNote[] = [];
  const sitesSet = new Set<string>(knownSites);
  const periodsSet = new Set<string>();

  for (let i = 0; i < rawLines.length; i++) {
    const original = rawLines[i].trim();
    if (!original) continue;
    const lineNumber = i + 1;
    lines.push({ lineNumber, text: original });

    const clean = stripWhatsappPrefix(original);
    const period = extractPeriod(clean);
    if (period) periodsSet.add(period);
    const site = extractSite(clean, Array.from(sitesSet));
    if (site) sitesSet.add(site);

    // 1. Reach / enrollment growth: "increased from 68 to 112" or "grew from 40 to 65"
    const growthMatch = clean.match(
      /(?:reach|enrol(?:l|led|ment)|beneficiaries|children|students|learners)[^.\n]{0,45}?\b(?:increased|grew|rose|expanded|up)\s+from\s+(\d+)\s+(?:to|->)\s+(\d+)/i
    );
    if (growthMatch) {
      const prev = Number(growthMatch[1]);
      const curr = Number(growthMatch[2]);
      if (Number.isFinite(prev) && Number.isFinite(curr)) {
        reachMentions.push({
          value: curr,
          previousValue: prev,
          kind: 'reach_growth',
          site,
          period,
          lineNumber,
          rawLine: original,
        });
      }
    }

    // 2. Direct enrollment / unique reach mentions
    const enrollPatterns = [
      /(\d+)\s+(?:unique\s+)?(?:children|students|learners|kids|beneficiaries|participants)\s+(?:enrolled|registered|on\s+roll|reached)/i,
      /(\d+)\s+(?:unique\s+)?(?:enrolled|registered|active)\s+(?:children|students|learners|kids|beneficiaries|participants)/i,
      /(?:enrolled|enrollment|enrolment|registered|unique\s+(?:reach|beneficiaries|learners|children|students)|total\s+reach)\s*(?::|is|was|at|of|=)?\s*(\d+)/i,
    ];
    if (!growthMatch) {
      for (const re of enrollPatterns) {
        const m = clean.match(re);
        if (m) {
          const val = Number(m[1]);
          if (Number.isFinite(val) && val >= 0) {
            reachMentions.push({
              value: val,
              kind: 'enrolled',
              site,
              period,
              lineNumber,
              rawLine: original,
            });
            break;
          }
        }
      }
    }

    // 3. Attendance mentions (e.g. "26 attended", "attended: 26/34", "attendance 68%")
    const attRatioMatch = clean.match(
      /(?:attended|attendance|present)\s*(?::|is|was|of)?\s*(\d+)\s*(?:\/|out\s+of)\s*(\d+)/i
    );
    const attCountMatch = clean.match(
      /(\d+)\s+(?:children|students|learners|kids|participants)?\s*(?:attended|present|showed\s+up|came)/i
    );
    const attLabelCountMatch = clean.match(
      /(?:attendance|attended|present)\s*(?::|is|was|=)\s*(\d+)(?!\s*%)/i
    );
    const attPctMatch = clean.match(/attendance(?:\s+rate)?\s*(?::|is|was|at|around)?\s*(\d+(?:\.\d+)?)\s*%/i);

    if (attRatioMatch || attCountMatch || attLabelCountMatch || attPctMatch) {
      const mention: TextAttendanceMention = {
        site,
        period,
        lineNumber,
        rawLine: original,
      };
      if (attRatioMatch) {
        mention.attended = Number(attRatioMatch[1]);
        mention.expected = Number(attRatioMatch[2]);
      } else if (attCountMatch) {
        mention.attended = Number(attCountMatch[1]);
      } else if (attLabelCountMatch) {
        mention.attended = Number(attLabelCountMatch[1]);
      }
      if (attPctMatch) {
        mention.ratePercent = Number(attPctMatch[1]);
      }
      attendanceMentions.push(mention);
    }

    // 4. Sessions conducted mentions
    const sessRatioMatch = clean.match(
      /(\d+)\s*(?:\/|out\s+of)\s*(\d+)\s+(?:planned\s+)?(?:sessions|classes|clubs|workshops)/i
    );
    const sessBeforeMatch = clean.match(
      /(\d+)\s+(?:reading\s+)?(?:sessions|classes|workshops)\s+(?:conducted|held|completed|run|took\s+place)/i
    );
    const sessAfterMatch = clean.match(
      /(?:sessions|classes)\s*(?:conducted|held)?\s*(?::|is|was|=)\s*(\d+)/i
    );
    if (sessRatioMatch) {
      sessionMentions.push({
        sessionsConducted: Number(sessRatioMatch[1]),
        plannedSessions: Number(sessRatioMatch[2]),
        site,
        period,
        lineNumber,
        rawLine: original,
      });
    } else if (sessBeforeMatch) {
      sessionMentions.push({
        sessionsConducted: Number(sessBeforeMatch[1]),
        site,
        period,
        lineNumber,
        rawLine: original,
      });
    } else if (sessAfterMatch) {
      sessionMentions.push({
        sessionsConducted: Number(sessAfterMatch[1]),
        site,
        period,
        lineNumber,
        rawLine: original,
      });
    }

    // 5. Learning outcomes / assessments mentions
    const hasBaseline = /\b(baseline|pre-?test|initial\s+assessment)\b/i.test(clean);
    const hasFollowup = /\b(follow-?up|endline|post-?test|final\s+assessment|midline)\b/i.test(clean);
    const hasReadingEval =
      hasBaseline ||
      hasFollowup ||
      /\b(reading\s+(?:level|score|test|assessment|check)|improved|stayed\s+(?:the\s+)?same|declined|no\s+improvement|limited\s+improvement|assessed|tested)\b/i.test(
        clean
      );

    if (hasReadingEval) {
      const testedMatch = clean.match(/(\d+)\s+(?:children|students|learners)?\s*(?:tested|assessed)/i);
      const improvedMatch = clean.match(/(\d+)\s+(?:out\s+of\s+(\d+)\s+)?improved/i);
      const sameMatch = clean.match(/(\d+)\s+(?:stayed\s+(?:the\s+)?same|unchanged|no\s+change)/i);
      const declinedMatch = clean.match(/(\d+)\s+(?:declined|dropped)/i);
      const avgMatch = clean.match(
        /(?:average|avg|mean)\s+(?:score|reading\s+score)?\s*(?::|was|is|of)?\s*(\d+(?:\.\d+)?)(?:\s*\/\s*(\d+))?/i
      );

      let phase: TextAssessmentMention['phase'] = 'general';
      if (hasBaseline && hasFollowup) phase = 'comparison';
      else if (hasBaseline) phase = 'baseline';
      else if (hasFollowup) phase = 'followup';

      assessmentMentions.push({
        phase,
        testedCount: testedMatch
          ? Number(testedMatch[1])
          : improvedMatch?.[2]
            ? Number(improvedMatch[2])
            : undefined,
        improvedCount: improvedMatch ? Number(improvedMatch[1]) : undefined,
        unchangedCount: sameMatch ? Number(sameMatch[1]) : undefined,
        declinedCount: declinedMatch ? Number(declinedMatch[1]) : undefined,
        avgScore: avgMatch ? Number(avgMatch[1]) : undefined,
        maxScore: avgMatch?.[2] ? Number(avgMatch[2]) : undefined,
        summaryText: clean,
        site,
        period,
        lineNumber,
        rawLine: original,
      });
    }

    // 6. Qualitative field patterns & data quality cues
    if (
      /\b(exam|exams|harvest|migration|travel|rain|monsoon|illness|sick|festival|wedding|work|chores|dropped\s+out|irregular)\b/i.test(
        clean
      )
    ) {
      qualitativeNotes.push({
        theme: /\b(dropped\s+out|dropout)\b/i.test(clean) ? 'dropout_risk' : 'absence_reason',
        description: clean,
        site,
        period,
        lineNumber,
        rawLine: original,
      });
    }

    if (
      /\b(no\s+books|shortage|lack\s+of|volunteer\s+absent|staff\s+turnover|facilitator\s+left|cancelled|closed|delayed|no\s+space|power\s+cut)\b/i.test(
        clean
      )
    ) {
      qualitativeNotes.push({
        theme: 'operational_gap',
        description: clean,
        site,
        period,
        lineNumber,
        rawLine: original,
      });
    }

    if (
      /\b(missing|not\s+recorded|incomplete|lost|forgot|pending|not\s+submitted|no\s+baseline|no\s+follow-?up|not\s+tested|didn't\s+test|could\s+not\s+assess|roughly|approx(?:imate)?|estimate)\b/i.test(
        clean
      )
    ) {
      qualitativeNotes.push({
        theme: 'data_gap',
        description: clean,
        site,
        period,
        lineNumber,
        rawLine: original,
      });
    }

    if (
      /\b(limited\s+improvement|little\s+progress|barely\s+improved|struggling|below\s+grade|cannot\s+read)\b/i.test(
        clean
      )
    ) {
      qualitativeNotes.push({
        theme: 'learning_barrier',
        description: clean,
        site,
        period,
        lineNumber,
        rawLine: original,
      });
    }
  }

  return {
    lines,
    reachMentions,
    attendanceMentions,
    sessionMentions,
    assessmentMentions,
    qualitativeNotes,
    detectedSites: Array.from(sitesSet),
    detectedPeriods: Array.from(periodsSet),
  };
}
