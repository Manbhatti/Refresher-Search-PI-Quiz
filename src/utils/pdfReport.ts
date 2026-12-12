import type { StudyProgressState, TopicData } from '../types/study.ts';
import { computeProgressSummary, formatMinutes, OPT_LETTERS } from './studyProgress.ts';

function pdfCleanText(str: string): string {
  return String(str || '')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/\u2026/g, '...')
    .replace(/\u2022/g, '*')
    .replace(/\u00A3/g, 'GBP ')
    .replace(/[^\x20-\x7E]/g, ' ')
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

function wrapPlainLines(text: string, maxChars: number): string[] {
  const clean = String(text || '')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/\u2026/g, '...')
    .replace(/\u2022/g, '*')
    .replace(/\u00A3/g, 'GBP ')
    .replace(/[^\x20-\x7E\n]/g, ' ');
  const paragraphs = clean.split(/\n/);
  const out: string[] = [];
  paragraphs.forEach((para) => {
    const words = para.trim().split(/\s+/).filter(Boolean);
    if (words.length === 0) {
      out.push('');
      return;
    }
    let line = '';
    words.forEach((w) => {
      if (!line) {
        line = w;
      } else if ((line + ' ' + w).length <= maxChars) {
        line += ' ' + w;
      } else {
        out.push(line);
        line = w;
      }
    });
    if (line) out.push(line);
  });
  return out;
}

export function buildStudyReportPdfBytes(
  topics: TopicData[],
  appState: StudyProgressState
): Uint8Array<ArrayBuffer> {
  const summary = computeProgressSummary(topics, appState);
  const reg = appState.registration;
  const candidateName = reg.fullName || 'Not provided';
  const collegeName = reg.collegeName || 'Mantec College UK';
  const studyDate = reg.studyDate || '2026-12-10';
  const declStatus = reg.declarationSigned ? 'Signed' : 'Not checked';

  const pages: string[] = [];
  let cmds: string[] = [];
  let y = 785;
  const left = 45;
  const pageWidth = 595;
  const usableW = pageWidth - left * 2;

  function startNewPage() {
    if (cmds.length > 0) {
      pages.push(cmds.join('\n'));
    }
    cmds = [];
    y = 790;
    cmds.push('0.078 0.169 0.302 RG 1.5 w 45 812 m 550 812 l S');
    cmds.push(
      `BT /F1 8 Tf 0.28 0.33 0.41 rg 45 818 Td (${pdfCleanText(
        `SIA DS Refresher & Physical Intervention Study Report - ${candidateName}`
      )}) Tj ET`
    );
  }

  function ensureSpace(needed: number) {
    if (y - needed < 50) {
      startNewPage();
    }
  }

  function drawHeading(titleText: string, isRed = false) {
    ensureSpace(28);
    y -= 8;
    cmds.push(isRed ? '0.725 0.110 0.110 rg' : '0.078 0.169 0.302 rg');
    cmds.push(`BT /F2 12 Tf ${left} ${y} Td (${pdfCleanText(titleText)}) Tj ET`);
    y -= 5;
    cmds.push(`0.706 0.325 0.035 RG 1.2 w ${left} ${y} m ${left + usableW} ${y} l S`);
    y -= 14;
  }

  function drawLine(text: string, font: 'F1' | 'F2', size: number, colorRgb: string, indent = 0) {
    const x = left + indent;
    const maxChars = Math.floor((usableW - indent) / (size * 0.52));
    const wrapped = wrapPlainLines(text, maxChars);
    wrapped.forEach((ln) => {
      ensureSpace(size + 5);
      cmds.push(`BT /${font} ${size} Tf ${colorRgb} ${x} ${y} Td (${pdfCleanText(ln)}) Tj ET`);
      y -= size + 4;
    });
  }

  function drawProgressBarRow(label: string, pct: number, detail: string) {
    ensureSpace(24);
    cmds.push(`BT /F2 9.5 Tf 0.06 0.09 0.16 rg ${left} ${y} Td (${pdfCleanText(label)}) Tj ET`);
    cmds.push(`BT /F2 9.5 Tf 0.078 0.169 0.302 rg 490 ${y} Td (${pct}%) Tj ET`);
    y -= 10;
    cmds.push(`0.89 0.91 0.94 rg ${left} ${y} 400 7 re f`);
    const fillW = Math.max(2, Math.round((pct / 100) * 400));
    cmds.push(pct >= 80 ? '0.082 0.502 0.239 rg' : '0.706 0.325 0.035 rg');
    cmds.push(`${left} ${y} ${fillW} 7 re f`);
    y -= 11;
    drawLine(detail, 'F1', 8.5, '0.28 0.33 0.41 rg', 0);
    y -= 3;
  }

  cmds.push('0.078 0.169 0.302 rg 0 745 595 97 re f');
  cmds.push('0.706 0.325 0.035 rg 0 741 595 4 re f');
  cmds.push(
    `BT /F2 16 Tf 1 1 1 rg 45 802 Td (${pdfCleanText(
      'DS Refresher & Physical Intervention Study Report'
    )}) Tj ET`
  );
  cmds.push(
    `BT /F1 10 Tf 0.89 0.92 0.96 rg 45 782 Td (${pdfCleanText(
      'Candidate Progress, Written Answers Assessment & Marked MCQ Results'
    )}) Tj ET`
  );
  cmds.push(
    `BT /F2 9.5 Tf 0.98 0.80 0.45 rg 45 760 Td (${pdfCleanText(
      `Name: ${candidateName}   |   College: ${collegeName}   |   Date: ${studyDate}   |   Declaration: ${declStatus}`
    )}) Tj ET`
  );
  y = 718;

  drawHeading('a) Full Progress Report');
  drawLine(
    `Overall Course Completion: ${summary.overallPct}%   |   Topics Marked as Read: ${summary.readCount}/${summary.totalTopics}   |   Study Time Logged: ${formatMinutes(summary.completedMinutes)} of ${formatMinutes(summary.totalMinutes)}`,
    'F2',
    9.5,
    '0.06 0.09 0.16 rg'
  );
  drawLine(
    `Overall MCQ Score: ${summary.correctMcq}/${summary.totalMcq} (${summary.mcqPct}%)   |   DS Refresher MCQs: ${summary.dsMcqCorrect}/${summary.dsMcqTotal} (${summary.dsMcqPct}%)   |   Physical Intervention MCQs: ${summary.piMcqCorrect}/${summary.piMcqTotal} (${summary.piMcqPct}%)`,
    'F1',
    9,
    '0.28 0.33 0.41 rg'
  );
  y -= 4;

  summary.perTopic.forEach((p) => {
    const tMcqPct = Math.round((p.mcqCorrect / p.mcqTotal) * 100);
    drawProgressBarRow(
      `${p.topic.title} (${p.topic.studyTimeLabel})`,
      p.topicPct,
      `Theory: ${p.isRead ? 'Marked as Read' : 'Unread'}   |   Short Qs: ${p.shortDone}/${p.shortTotal}   |   MCQs: ${p.mcqDone}/${p.mcqTotal} answered (${p.mcqCorrect}/${p.mcqTotal} correct, ${tMcqPct}%)`
    );
  });

  drawHeading('b) Topics & Sections Marked as Read');
  const readTopics = summary.perTopic.filter((p) => p.isRead);
  if (readTopics.length === 0) {
    drawLine('No topics or sections have been marked as read yet.', 'F1', 9.5, '0.28 0.33 0.41 rg', 6);
  } else {
    readTopics.forEach((p) => {
      drawLine(`* ${p.topic.title} (${p.topic.studyTimeLabel})`, 'F2', 9.5, '0.082 0.502 0.239 rg', 6);
    });
  }

  drawHeading('c) Short-Answer Summary, Automated Assessment & Revision Guidance');
  summary.perTopic.forEach((p) => {
    ensureSpace(30);
    drawLine(
      `${p.topic.title} (${p.shortDone}/${p.shortTotal} answered, ${p.shortStrong} strong)`,
      'F2',
      10,
      '0.725 0.110 0.110 rg'
    );
    if (p.weakAreas.length > 0) {
      drawLine(`Revision suggestion: ${p.weakAreas.join('; ')}.`, 'F2', 8.8, '0.573 0.251 0.055 rg', 8);
    } else {
      drawLine('Revision suggestion: Complete and strong across all areas.', 'F2', 8.8, '0.082 0.502 0.239 rg', 8);
    }
    p.shortDetails.forEach((d) => {
      drawLine(d.sq.prompt, 'F2', 8.8, '0.06 0.09 0.16 rg', 8);
      drawLine(`Student Answer: ${d.answer ? d.answer : '[Not answered]'}`, 'F1', 8.5, '0.18 0.22 0.28 rg', 14);
      drawLine(`Assessment: ${d.assessment.commentary}`, 'F1', 8.5, '0.28 0.33 0.41 rg', 14);
      y -= 2;
    });
    y -= 4;
  });

  drawHeading(`d) Marked MCQ Results (${summary.correctMcq}/${summary.totalMcq} - ${summary.mcqPct}%)`);
  drawLine(
    `Section 1 (DS Refresher): ${summary.dsMcqCorrect}/${summary.dsMcqTotal} (${summary.dsMcqPct}%)   |   Section 2 (Physical Intervention): ${summary.piMcqCorrect}/${summary.piMcqTotal} (${summary.piMcqPct}% - 80% pass benchmark)`,
    'F2',
    9,
    '0.078 0.169 0.302 rg'
  );
  y -= 3;

  summary.perTopic.forEach((p) => {
    drawLine(`${p.topic.title} (${p.mcqCorrect}/${p.mcqTotal} correct)`, 'F2', 9.5, '0.078 0.169 0.302 rg');
    p.mcqDetails.forEach((d) => {
      let markLabel = 'UNANSWERED';
      let rgb = '0.28 0.33 0.41 rg';
      let chosenStr = 'No option selected';
      if (d.answered && typeof d.chosenIdx === 'number') {
        chosenStr = `${OPT_LETTERS[d.chosenIdx]}. ${d.mq.options[d.chosenIdx]}`;
        if (d.isRight) {
          markLabel = 'RIGHT';
          rgb = '0.082 0.502 0.239 rg';
        } else {
          markLabel = 'WRONG';
          rgb = '0.725 0.110 0.110 rg';
        }
      }
      const correctStr = `${OPT_LETTERS[d.mq.correctIndex]}. ${d.mq.options[d.mq.correctIndex]}`;
      drawLine(`[${markLabel}] ${d.mq.question}`, 'F2', 8.5, rgb, 8);
      drawLine(`Your choice: ${chosenStr}   |   Correct: ${correctStr}`, 'F1', 8.2, '0.25 0.29 0.35 rg', 16);
    });
    y -= 3;
  });

  if (cmds.length > 0) {
    pages.push(cmds.join('\n'));
  }

  const objects: string[] = [];
  objects.push('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');

  const pageObjNums: number[] = [];
  const firstPageObj = 5;
  for (let i = 0; i < pages.length; i++) {
    pageObjNums.push(firstPageObj + i * 2);
  }

  objects.push(
    `2 0 obj\n<< /Type /Pages /Kids [${pageObjNums.map((n) => `${n} 0 R`).join(' ')}] /Count ${pages.length} >>\nendobj\n`
  );
  objects.push('3 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n');
  objects.push('4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>\nendobj\n');

  for (let i = 0; i < pages.length; i++) {
    const pageObjNum = firstPageObj + i * 2;
    const contentObjNum = pageObjNum + 1;
    const streamStr = pages[i];
    objects.push(
      `${pageObjNum} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${contentObjNum} 0 R >>\nendobj\n`
    );
    objects.push(`${contentObjNum} 0 obj\n<< /Length ${streamStr.length} >>\nstream\n${streamStr}\nendstream\nendobj\n`);
  }

  const encoder = new TextEncoder();
  const chunks: Uint8Array[] = [];
  let byteLen = 0;
  const offsets: number[] = [0];

  function pushChunk(str: string) {
    const bytes = encoder.encode(str);
    chunks.push(bytes);
    byteLen += bytes.length;
  }

  pushChunk('%PDF-1.4\n');
  objects.forEach((objStr) => {
    offsets.push(byteLen);
    pushChunk(objStr);
  });

  const xrefOffset = byteLen;
  let xref = `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= objects.length; i++) {
    const offStr = String(offsets[i]).padStart(10, '0');
    xref += `${offStr} 00000 n \n`;
  }
  xref += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`;
  pushChunk(xref);

  const totalBuffer = new ArrayBuffer(byteLen);
  const totalBytes = new Uint8Array(totalBuffer);
  let cursor = 0;
  chunks.forEach((c) => {
    totalBytes.set(c, cursor);
    cursor += c.length;
  });
  return totalBytes;
}
