import { jsPDF } from 'jspdf';
import type { ProgrammeAnalysisResult } from '../types/programme';

export function exportInsightsToPdf(result: ProgrammeAnalysisResult): void {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 44;
  const maxWidth = pageWidth - margin * 2;
  let y = margin;

  const ensureSpace = (needed: number) => {
    if (y + needed > pageHeight - margin) {
      doc.addPage();
      y = margin;
    }
  };

  const writeWrapped = (
    text: string,
    options: {
      fontSize?: number;
      bold?: boolean;
      color?: [number, number, number];
      indent?: number;
      lineHeight?: number;
      spaceAfter?: number;
    } = {}
  ) => {
    const fontSize = options.fontSize ?? 10.5;
    const indent = options.indent ?? 0;
    const lineHeight = options.lineHeight ?? fontSize * 1.45;
    const spaceAfter = options.spaceAfter ?? 6;
    doc.setFont('helvetica', options.bold ? 'bold' : 'normal');
    doc.setFontSize(fontSize);
    doc.setTextColor(...(options.color ?? [15, 23, 42]));

    const lines = doc.splitTextToSize(text, maxWidth - indent) as string[];
    for (const line of lines) {
      ensureSpace(lineHeight);
      doc.text(line, margin + indent, y);
      y += lineHeight;
    }
    y += spaceAfter;
  };

  const drawSectionHeading = (title: string) => {
    ensureSpace(34);
    y += 6;
    doc.setDrawColor(203, 213, 225);
    doc.line(margin, y, pageWidth - margin, y);
    y += 18;
    writeWrapped(title, {
      fontSize: 13.5,
      bold: true,
      color: [29, 78, 216],
      spaceAfter: 8,
    });
  };

  // Header
  writeWrapped('Insight Helper — Programme Learning Report', {
    fontSize: 18,
    bold: true,
    color: [15, 23, 42],
    spaceAfter: 4,
  });
  writeWrapped('Understand what your data is really telling you', {
    fontSize: 10.5,
    color: [71, 85, 105],
    spaceAfter: 10,
  });

  const sourceLabel =
    result.source === 'sample'
      ? `Data Source: Fictional Sample Data${result.sampleLabel ? ` (${result.sampleLabel})` : ''}`
      : 'Data Source: User-Provided Data';

  writeWrapped(`${sourceLabel}   |   Analysed: ${result.analysisDate}`, {
    fontSize: 9.5,
    bold: true,
    color: [30, 64, 175],
    spaceAfter: 3,
  });
  writeWrapped(`Method: ${result.analysisMethodLabel}`, {
    fontSize: 9.5,
    color: [71, 85, 105],
    spaceAfter: 10,
  });

  writeWrapped(result.programmeSummary, {
    fontSize: 10.5,
    color: [30, 41, 59],
    spaceAfter: 8,
  });

  // Metrics
  drawSectionHeading('Programme Overview (Four Core Metrics)');
  const metrics = [
    result.metrics.reach,
    result.metrics.learningOutcomes,
    result.metrics.attendance,
    result.metrics.sessionsConducted,
  ];
  for (const m of metrics) {
    writeWrapped(`${m.title}: ${m.primaryValue}`, {
      fontSize: 11,
      bold: true,
      spaceAfter: 2,
    });
    if (m.secondaryDetail) {
      writeWrapped(m.secondaryDetail, {
        fontSize: 9.5,
        color: [51, 65, 85],
        indent: 10,
        spaceAfter: 2,
      });
    }
    if (m.caveat) {
      writeWrapped(`Note: ${m.caveat}`, {
        fontSize: 9,
        color: [100, 116, 139],
        indent: 10,
        spaceAfter: 6,
      });
    } else {
      y += 4;
    }
  }

  // Key Insights
  drawSectionHeading('Key Insights');
  if (result.insights.length === 0) {
    writeWrapped(
      'No reliable programme insights could be generated from the provided input.',
      { fontSize: 10.5, color: [71, 85, 105] }
    );
  } else {
    result.insights.forEach((insight, idx) => {
      ensureSpace(90);
      writeWrapped(`${idx + 1}. ${insight.title}`, {
        fontSize: 12,
        bold: true,
        color: [15, 23, 42],
        spaceAfter: 4,
      });
      writeWrapped(`[Confirmed observation] What we observed: ${insight.whatWeObserved}`, {
        fontSize: 10,
        indent: 8,
        spaceAfter: 4,
      });
      if (insight.supportingEvidence.length > 0) {
        writeWrapped('Supporting evidence:', {
          fontSize: 10,
          bold: true,
          indent: 8,
          spaceAfter: 2,
        });
        insight.supportingEvidence.forEach((ev) => {
          writeWrapped(`• ${ev.sourceRef}: ${ev.excerpt}`, {
            fontSize: 9.2,
            color: [51, 65, 85],
            indent: 18,
            spaceAfter: 2,
          });
        });
      }
      writeWrapped(`[Possible explanation] Why it matters: ${insight.whyItMatters}`, {
        fontSize: 10,
        indent: 8,
        spaceAfter: 3,
      });
      insight.possibleExplanations.forEach((exp) => {
        writeWrapped(`• Possible explanation: ${exp}`, {
          fontSize: 9.5,
          color: [71, 85, 105],
          indent: 18,
          spaceAfter: 2,
        });
      });
      writeWrapped('[Suggested action] What to investigate next:', {
        fontSize: 10,
        bold: true,
        indent: 8,
        spaceAfter: 2,
      });
      insight.whatToInvestigateNext.forEach((step) => {
        writeWrapped(`• ${step}`, {
          fontSize: 9.5,
          color: [30, 64, 175],
          indent: 18,
          spaceAfter: 2,
        });
      });
      y += 8;
    });
  }

  // Data Quality
  drawSectionHeading('Data Quality & Verification Notes');
  if (result.dataQuality.length === 0) {
    writeWrapped('No major data quality gaps were flagged in the supplied input.', {
      fontSize: 10,
      color: [51, 65, 85],
    });
  } else {
    result.dataQuality.forEach((dq) => {
      writeWrapped(`• ${dq.title} (${dq.severity.toUpperCase()})`, {
        fontSize: 10.5,
        bold: true,
        spaceAfter: 2,
      });
      writeWrapped(dq.description, {
        fontSize: 9.5,
        color: [51, 65, 85],
        indent: 12,
        spaceAfter: 2,
      });
      writeWrapped(`Why it limits analysis: ${dq.whyItLimitsAnalysis}`, {
        fontSize: 9.2,
        color: [146, 64, 14],
        indent: 12,
        spaceAfter: 6,
      });
    });
  }

  // Questions Worth Asking
  drawSectionHeading('Questions Worth Asking Your Team');
  result.questionsWorthAsking.forEach((q, idx) => {
    writeWrapped(`${idx + 1}. ${q}`, {
      fontSize: 10,
      color: [30, 41, 59],
      indent: 6,
      spaceAfter: 4,
    });
  });

  const slug = result.source === 'sample' ? 'hope-reading-clubs-pune-sample' : 'programme-insights';
  doc.save(`insight-helper-${slug}.pdf`);
}
