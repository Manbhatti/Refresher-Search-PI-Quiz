import type {
  ShortQuestionItem,
  StudyProgressState,
  TopicData,
} from '../types/study.ts';

export const OPT_LETTERS = ['A', 'B', 'C', 'D'] as const;

export interface ShortAssessment {
  status: 'unattempted' | 'strong' | 'revise';
  matchedCount: number;
  totalConcepts: number;
  missingLabels: string[];
  commentary: string;
}

export interface TopicProgressDetail {
  topic: TopicData;
  isRead: boolean;
  shortDone: number;
  shortTotal: number;
  shortStrong: number;
  shortDetails: {
    sq: ShortQuestionItem;
    answer: string;
    assessment: ShortAssessment;
  }[];
  mcqDone: number;
  mcqTotal: number;
  mcqCorrect: number;
  mcqDetails: {
    mq: TopicData['mcqs'][number];
    answered: boolean;
    chosenIdx: number | undefined;
    isRight: boolean;
  }[];
  topicPct: number;
  weakAreas: string[];
}

export interface ProgressSummary {
  readCount: number;
  totalTopics: number;
  completedMinutes: number;
  totalMinutes: number;
  answeredShort: number;
  totalShort: number;
  strongShort: number;
  answeredMcq: number;
  totalMcq: number;
  correctMcq: number;
  mcqPct: number;
  dsMcqCorrect: number;
  dsMcqTotal: number;
  dsMcqPct: number;
  piMcqCorrect: number;
  piMcqTotal: number;
  piMcqPct: number;
  overallPct: number;
  perTopic: TopicProgressDetail[];
}

export function assessShortQuestion(sq: ShortQuestionItem, userAnswer: string): ShortAssessment {
  const text = (userAnswer || '').trim();
  if (!text) {
    return {
      status: 'unattempted',
      matchedCount: 0,
      totalConcepts: sq.concepts.length,
      missingLabels: sq.concepts.map((c) => c.label),
      commentary: 'Not attempted. Revise the study notes and use the clue card before writing your response.',
    };
  }

  const lower = text.toLowerCase();
  let matchedCount = 0;
  const missingLabels: string[] = [];

  sq.concepts.forEach((concept) => {
    const found = concept.terms.some((term) => lower.includes(term.toLowerCase()));
    if (found) {
      matchedCount += 1;
    } else {
      missingLabels.push(concept.label);
    }
  });

  const total = sq.concepts.length;
  const ratio = total > 0 ? matchedCount / total : 0;
  let commentary = '';

  if (ratio >= 0.75) {
    commentary = `Good coverage (${matchedCount}/${total} key points matched).`;
    if (missingLabels.length > 0) {
      commentary += ` To make it complete, also mention: ${missingLabels.join('; ')}.`;
    }
  } else if (matchedCount > 0) {
    commentary = `Partial coverage (${matchedCount}/${total} key points matched). Revise and add: ${missingLabels.join('; ')}.`;
  } else {
    commentary = `Brief or off-target response (0/${total} key source concepts detected). Review the study material on: ${missingLabels.join('; ')}.`;
  }

  return {
    status: ratio >= 0.75 ? 'strong' : 'revise',
    matchedCount,
    totalConcepts: total,
    missingLabels,
    commentary,
  };
}

export function computeProgressSummary(
  topics: TopicData[],
  appState: StudyProgressState
): ProgressSummary {
  const totalTopics = topics.length;
  let readCount = 0;
  let totalMinutes = 0;
  let completedMinutes = 0;

  let totalShort = 0;
  let answeredShort = 0;
  let strongShort = 0;

  let totalMcq = 0;
  let answeredMcq = 0;
  let correctMcq = 0;

  let dsMcqTotal = 0;
  let dsMcqCorrect = 0;
  let piMcqTotal = 0;
  let piMcqCorrect = 0;

  const perTopic: TopicProgressDetail[] = topics.map((topic) => {
    const isRead = Boolean(appState.readTopics[topic.id]);
    if (isRead) {
      readCount += 1;
      completedMinutes += topic.studyMinutes;
    }
    totalMinutes += topic.studyMinutes;

    let tShortDone = 0;
    let tShortStrong = 0;
    const shortDetails = topic.shortQuestions.map((sq) => {
      const ans = (appState.shortAnswers[sq.id] || '').trim();
      const assessment = assessShortQuestion(sq, ans);
      if (ans.length > 0) tShortDone += 1;
      if (assessment.status === 'strong') tShortStrong += 1;
      return { sq, answer: ans, assessment };
    });

    totalShort += topic.shortQuestions.length;
    answeredShort += tShortDone;
    strongShort += tShortStrong;

    let tMcqDone = 0;
    let tMcqCorrect = 0;
    const mcqDetails = topic.mcqs.map((mq) => {
      const chosenIdx = appState.mcqAnswers[mq.id];
      const answered = typeof chosenIdx === 'number';
      const isRight = answered && chosenIdx === mq.correctIndex;
      if (answered) tMcqDone += 1;
      if (isRight) tMcqCorrect += 1;
      return { mq, answered, chosenIdx, isRight };
    });

    totalMcq += topic.mcqs.length;
    answeredMcq += tMcqDone;
    correctMcq += tMcqCorrect;

    if (topic.section === 'ds') {
      dsMcqTotal += topic.mcqs.length;
      dsMcqCorrect += tMcqCorrect;
    } else {
      piMcqTotal += topic.mcqs.length;
      piMcqCorrect += tMcqCorrect;
    }

    const readPart = isRead ? 20 : 0;
    const shortPart = topic.shortQuestions.length > 0 ? (tShortDone / topic.shortQuestions.length) * 40 : 0;
    const mcqPart = topic.mcqs.length > 0 ? (tMcqDone / topic.mcqs.length) * 40 : 0;
    const topicPct = Math.round(readPart + shortPart + mcqPart);

    const weakAreas: string[] = [];
    if (!isRead) weakAreas.push('Read and mark the theory section as read');
    const reviseShort = shortDetails.filter((d) => d.assessment.status !== 'strong');
    if (reviseShort.length > 0) {
      weakAreas.push(`${reviseShort.length} short-answer question(s) need fuller detail or completion`);
    }
    const wrongOrBlankMcqs = mcqDetails.filter((d) => !d.isRight);
    if (wrongOrBlankMcqs.length > 0) {
      weakAreas.push(`${wrongOrBlankMcqs.length} MCQ(s) incorrect or unanswered`);
    }

    return {
      topic,
      isRead,
      shortDone: tShortDone,
      shortTotal: topic.shortQuestions.length,
      shortStrong: tShortStrong,
      shortDetails,
      mcqDone: tMcqDone,
      mcqTotal: topic.mcqs.length,
      mcqCorrect: tMcqCorrect,
      mcqDetails,
      topicPct,
      weakAreas,
    };
  });

  const overallPct =
    totalTopics > 0
      ? Math.round(perTopic.reduce((acc, item) => acc + item.topicPct, 0) / totalTopics)
      : 0;
  const mcqPct = totalMcq > 0 ? Math.round((correctMcq / totalMcq) * 100) : 0;
  const dsMcqPct = dsMcqTotal > 0 ? Math.round((dsMcqCorrect / dsMcqTotal) * 100) : 0;
  const piMcqPct = piMcqTotal > 0 ? Math.round((piMcqCorrect / piMcqTotal) * 100) : 0;

  return {
    readCount,
    totalTopics,
    completedMinutes,
    totalMinutes,
    answeredShort,
    totalShort,
    strongShort,
    answeredMcq,
    totalMcq,
    correctMcq,
    mcqPct,
    dsMcqCorrect,
    dsMcqTotal,
    dsMcqPct,
    piMcqCorrect,
    piMcqTotal,
    piMcqPct,
    overallPct,
    perTopic,
  };
}

export function formatMinutes(mins: number): string {
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (h === 0) return `${m} mins`;
  if (m === 0) return `${h} hrs`;
  return `${h} hrs ${m} mins`;
}
