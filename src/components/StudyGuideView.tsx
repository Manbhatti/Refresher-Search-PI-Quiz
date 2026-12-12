import { useCallback, useMemo, useState } from 'react';
import type {
  ProtectionSettings,
  StudyProgressState,
  TopicData,
} from '../types/study.ts';
import { saveUserProgress } from '../utils/localAuthStore.ts';
import { buildStudyReportPdfBytes } from '../utils/pdfReport.ts';
import {
  computeProgressSummary,
  formatMinutes,
  OPT_LETTERS,
} from '../utils/studyProgress.ts';

interface StudyGuideViewProps {
  userId: string;
  topics: TopicData[];
  initialProgress: StudyProgressState;
  settings: ProtectionSettings;
}

export function StudyGuideView({
  userId,
  topics,
  initialProgress,
  settings,
}: StudyGuideViewProps) {
  const [appState, setAppState] = useState<StudyProgressState>(initialProgress);
  const [flippedCards, setFlippedCards] = useState<Record<string, boolean>>({});
  const [pdfNotice, setPdfNotice] = useState<{ type: 'success' | 'warn'; text: string } | null>(null);
  const [resetArmed, setResetArmed] = useState(false);
  const [resetMsg, setResetMsg] = useState('');
  const [previewNonce, setPreviewNonce] = useState(0);

  const updateAndSave = useCallback(
    (updater: (prev: StudyProgressState) => StudyProgressState, _immediate = false) => {
      setAppState((prev) => {
        const next = updater(prev);
        saveUserProgress(userId, next);
        return next;
      });
    },
    [userId]
  );

  const summary = useMemo(() => {
    void previewNonce;
    return computeProgressSummary(topics, appState);
  }, [topics, appState, previewNonce]);

  const dsTopics = useMemo(() => topics.filter((t) => t.section === 'ds'), [topics]);
  const piTopics = useMemo(() => topics.filter((t) => t.section === 'pi'), [topics]);

  function toggleFlipCard(cardKey: string) {
    setFlippedCards((prev) => ({
      ...prev,
      [cardKey]: !prev[cardKey],
    }));
  }

  function handleToggleRead(topicId: string) {
    updateAndSave(
      (prev) => ({
        ...prev,
        readTopics: {
          ...prev.readTopics,
          [topicId]: !prev.readTopics[topicId],
        },
      }),
      true
    );
  }

  function handleShortAnswerChange(qId: string, val: string) {
    updateAndSave((prev) => ({
      ...prev,
      shortAnswers: {
        ...prev.shortAnswers,
        [qId]: val,
      },
    }));
  }

  function handleSelectMcq(qId: string, idx: number) {
    updateAndSave(
      (prev) => ({
        ...prev,
        mcqAnswers: {
          ...prev.mcqAnswers,
          [qId]: idx,
        },
      }),
      true
    );
  }

  function handleDownloadPdfReport() {
    if (!settings.allowPdfReportExport) {
      setPdfNotice({
        type: 'warn',
        text: 'PDF report downloads have been disabled by the course administrator.',
      });
      return;
    }

    try {
      const pdfBytes = buildStudyReportPdfBytes(topics, appState);
      const blob = new Blob([pdfBytes], { type: 'application/pdf' });
      const safeName = (appState.registration.fullName || 'Candidate').replace(/[^a-zA-Z0-9_-]+/g, '_');
      const fileName = `DS_Refresher_Report_${safeName}.pdf`;

      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = fileName;
      link.style.display = 'none';
      document.body.appendChild(link);
      link.click();
      window.setTimeout(() => {
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
      }, 1200);

      setPdfNotice({
        type: 'success',
        text: `PDF report generated and download started (${fileName}).`,
      });
    } catch {
      setPdfNotice({
        type: 'warn',
        text: 'Could not start automatic PDF download in this browser viewer.',
      });
    }
  }

  function handleResetAll() {
    if (!resetArmed) {
      setResetArmed(true);
      setResetMsg('This will clear all saved answers, MCQ marks, and read statuses.');
      return;
    }
    setResetArmed(false);
    setResetMsg('All study progress has been reset.');
    updateAndSave(
      (prev) => ({
        registration: {
          fullName: prev.registration.fullName,
          collegeName: prev.registration.collegeName || 'Mantec College UK',
          studyDate: prev.registration.studyDate || '2026-12-10',
          declarationSigned: false,
        },
        readTopics: {},
        shortAnswers: {},
        mcqAnswers: {},
      }),
      true
    );
  }

  function renderTopicBlock(topic: TopicData) {
    const isRead = Boolean(appState.readTopics[topic.id]);
    let mcqAnswered = 0;
    let mcqCorrect = 0;
    topic.mcqs.forEach((mq) => {
      const chosen = appState.mcqAnswers[mq.id];
      if (typeof chosen === 'number') {
        mcqAnswered += 1;
        if (chosen === mq.correctIndex) mcqCorrect += 1;
      }
    });
    const mcqPct = topic.mcqs.length > 0 ? Math.round((mcqCorrect / topic.mcqs.length) * 100) : 0;

    return (
      <article key={topic.id} className="topic-block" id={`topic-block-${topic.id}`}>
        <div className="topic-header">
          <div>
            <span className="topic-kicker">
              {topic.shortLabel} · Study Time: {topic.studyTimeLabel}
            </span>
            <h3 className="topic-title">{topic.title}</h3>
          </div>
          <div className="btn-row">
            <span className={`status-pill ${isRead ? 'status-pill--done' : ''}`}>
              {isRead ? 'Marked as Read' : 'Unread'}
            </span>
            <button
              type="button"
              className={`btn btn--read ${isRead ? 'is-read' : ''}`}
              onClick={() => handleToggleRead(topic.id)}
            >
              {isRead ? 'Marked as Read (Click to Undo)' : 'Mark as Read'}
            </button>
          </div>
        </div>

        <h4 className="topic-subhead">
          <span className="step-badge">A</span>Study Material &amp; Key Terms
        </h4>
        <div className="study-grid">
          {topic.studyCards.map((card, idx) => (
            <div key={idx} className={`study-card ${card.amber ? 'study-card--amber' : ''}`}>
              <h4>{card.heading}</h4>
              <div dangerouslySetInnerHTML={{ __html: card.html }} />
            </div>
          ))}
        </div>

        <p className="field-hint" style={{ marginBottom: 'var(--space-sm)' }}>
          <strong>Key Term Flip Cards:</strong> Click or tap any card below (or press Enter/Space) to
          flip between the key term and its definition.
        </p>
        <div className="flip-grid">
          {topic.flipTerms.map((ft, idx) => {
            const key = `${topic.id}-ft-${idx}`;
            const flipped = Boolean(flippedCards[key]);
            return (
              <div
                key={key}
                className={`flip-card ${flipped ? 'is-flipped' : ''}`}
                role="button"
                tabIndex={0}
                aria-pressed={flipped}
                onClick={() => toggleFlipCard(key)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    toggleFlipCard(key);
                  }
                }}
              >
                <div className="flip-card-inner">
                  <div className="flip-card-front">
                    <span className="flip-tag">Key Term</span>
                    <div className="flip-term">{ft.term}</div>
                    <span className="flip-action">Click or tap to reveal definition</span>
                  </div>
                  <div className="flip-card-back">
                    <span className="flip-tag">Definition</span>
                    <div className="flip-def">{ft.def}</div>
                    <span className="flip-action">Click or tap to flip back</span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <div className="btn-row" style={{ marginBottom: 'var(--space-md)' }}>
          <button
            type="button"
            className={`btn btn--read ${isRead ? 'is-read' : ''}`}
            onClick={() => handleToggleRead(topic.id)}
          >
            {isRead ? `${topic.shortLabel} Marked as Read` : `Mark ${topic.shortLabel} as Read`}
          </button>
        </div>

        <h4 className="topic-subhead">
          <span className="step-badge step-badge--amber">B</span>Short-Answer Knowledge Questions
        </h4>
        <p className="field-hint" style={{ marginBottom: 'var(--space-sm)' }}>
          Write your answers below. Each question includes a reversible clue flip card if you need
          guidance before writing.
        </p>
        <div className="qa-list">
          {topic.shortQuestions.map((sq) => {
            const val = appState.shortAnswers[sq.id] || '';
            const trimmed = val.trim();
            const words = trimmed ? trimmed.split(/\s+/).filter(Boolean).length : 0;
            const clueKey = `clue-${sq.id}`;
            const clueFlipped = Boolean(flippedCards[clueKey]);

            return (
              <div key={sq.id} className="qa-item">
                <label className="qa-label" htmlFor={`input-${sq.id}`}>
                  {sq.prompt}
                </label>
                <textarea
                  className="text-area"
                  id={`input-${sq.id}`}
                  placeholder="Type your answer in your own words..."
                  value={val}
                  onChange={(e) => handleShortAnswerChange(sq.id, e.target.value)}
                />
                <div className="qa-meta">
                  <span>
                    {trimmed
                      ? `Saved (${words} ${words === 1 ? 'word' : 'words'})`
                      : 'Not answered yet'}
                  </span>
                </div>
                <div
                  className={`flip-card flip-card--clue ${clueFlipped ? 'is-flipped' : ''}`}
                  role="button"
                  tabIndex={0}
                  aria-pressed={clueFlipped}
                  onClick={() => toggleFlipCard(clueKey)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      toggleFlipCard(clueKey);
                    }
                  }}
                >
                  <div className="flip-card-inner">
                    <div className="flip-card-front">
                      <span className="flip-tag">Study Clue Card</span>
                      <div className="flip-term">Need a hint for this question?</div>
                      <span className="flip-action">Click or tap to flip for a clue</span>
                    </div>
                    <div className="flip-card-back">
                      <span className="flip-tag">Question Clue</span>
                      <div className="flip-def">{sq.clue}</div>
                      <span className="flip-action">Click or tap to hide clue</span>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <h4 className="topic-subhead">
          <span className="step-badge">C</span>Multiple-Choice Knowledge Test
        </h4>
        <div className="mcq-list">
          {topic.mcqs.map((mq) => {
            const chosenIdx = appState.mcqAnswers[mq.id];
            const hasChoice = typeof chosenIdx === 'number';
            const isCorrect = hasChoice && chosenIdx === mq.correctIndex;

            return (
              <div key={mq.id} className="mcq-card">
                <p className="mcq-question">{mq.question}</p>
                <div className="mcq-options">
                  {mq.options.map((optText, idx) => {
                    let cls = 'mcq-option-btn';
                    if (hasChoice && idx === chosenIdx) {
                      cls += idx === mq.correctIndex ? ' is-selected-correct' : ' is-selected-wrong';
                    }
                    return (
                      <button
                        key={idx}
                        type="button"
                        className={cls}
                        onClick={() => handleSelectMcq(mq.id, idx)}
                      >
                        <span className="mcq-opt-key">{OPT_LETTERS[idx]}.</span>
                        <span>{optText}</span>
                      </button>
                    );
                  })}
                </div>
                <div
                  className={`mcq-feedback ${
                    hasChoice
                      ? isCorrect
                        ? 'mcq-feedback--correct'
                        : 'mcq-feedback--wrong'
                      : ''
                  }`}
                  role="status"
                  aria-live="polite"
                >
                  {!hasChoice
                    ? 'Select an option above to see instant feedback.'
                    : isCorrect
                      ? 'Correct'
                      : `Not quite right. Hint: ${mq.hint}`}
                </div>
              </div>
            );
          })}
        </div>

        <div className="topic-score-bar">
          <span>
            {topic.shortLabel} MCQ Score: {mcqCorrect} / {topic.mcqs.length} ({mcqPct}%
            {topic.id === 'pi' ? ' · Pass threshold: 80%' : ''})
          </span>
          <span>
            {mcqAnswered} / {topic.mcqs.length} answered
          </span>
        </div>
      </article>
    );
  }

  const readTopicsList = summary.perTopic.filter((p) => p.isRead);

  return (
    <>
      <nav className="main-nav" aria-label="Main course navigation">
        <span className="main-nav-label">Course Sections (In Order)</span>
        <ol className="nav-list">
          <li>
            <a className="nav-link" href="#sec-registration">
              1. Registration &amp; Requirements
            </a>
          </li>
          <li>
            <a className="nav-link nav-link--red" href="#sec-ds-refresher">
              2. Section 1: DS Refresher
            </a>
          </li>
          <li>
            <a className="nav-link nav-link--red" href="#sec-physical-intervention">
              3. Section 2: Physical Intervention
            </a>
          </li>
          <li>
            <a className="nav-link" href="#sec-pdf-report">
              4. Download PDF Report
            </a>
          </li>
          <li>
            <a className="nav-link" href="#sec-progress-dashboard">
              5. Progress Dashboard
            </a>
          </li>
        </ol>
      </nav>

      {/* 1. REGISTRATION & REQUIREMENTS */}
      <section id="sec-registration" className="major-section" aria-labelledby="heading-registration">
        <h2 id="heading-registration" className="major-heading">
          <span className="step-badge">1</span>1. Registration &amp; Requirements
        </h2>
        <p className="section-intro">
          Complete your candidate details below before you begin. Your name, college, and study date
          will appear at the top of your progress report. Your progress is saved automatically to your
          account as you study.
        </p>

        <div className="reg-grid">
          <div className="field-group">
            <label className="field-label" htmlFor="reg-fullname">
              Full Name
            </label>
            <span className="field-hint">
              Enter your full legal name as registered with your training provider.
            </span>
            <input
              className="text-input"
              id="reg-fullname"
              type="text"
              autoComplete="name"
              value={appState.registration.fullName}
              onChange={(e) =>
                updateAndSave((prev) => ({
                  ...prev,
                  registration: { ...prev.registration, fullName: e.target.value },
                }))
              }
            />
          </div>

          <div className="field-group">
            <label className="field-label" htmlFor="reg-college">
              College Name
            </label>
            <span className="field-hint">
              Defaults to Mantec College UK; edit if studying at another centre.
            </span>
            <input
              className="text-input"
              id="reg-college"
              type="text"
              value={appState.registration.collegeName}
              onChange={(e) =>
                updateAndSave((prev) => ({
                  ...prev,
                  registration: {
                    ...prev.registration,
                    collegeName: e.target.value,
                  },
                }))
              }
            />
          </div>

          <div className="field-group">
            <label className="field-label" htmlFor="reg-date">
              Date
            </label>
            <span className="field-hint">Today&apos;s study or submission date.</span>
            <input
              className="text-input"
              id="reg-date"
              type="date"
              value={appState.registration.studyDate}
              onChange={(e) =>
                updateAndSave((prev) => ({
                  ...prev,
                  registration: { ...prev.registration, studyDate: e.target.value },
                }))
              }
            />
          </div>
        </div>

        <div className="checkbox-row">
          <input
            id="reg-declaration"
            type="checkbox"
            checked={appState.registration.declarationSigned}
            onChange={(e) =>
              updateAndSave(
                (prev) => ({
                  ...prev,
                  registration: {
                    ...prev.registration,
                    declarationSigned: e.target.checked,
                  },
                }),
                true
              )
            }
          />
          <div>
            <label className="field-label" htmlFor="reg-declaration">
              Learner Declaration
            </label>
            <div className="field-hint">
              I declare that the work submitted for this assignment is entirely my own. I understand
              that a false declaration is a form of malpractice.
            </div>
          </div>
        </div>

        <div className="inset inset--amber">
          <strong>Course &amp; Study Requirements (From Course Workbooks):</strong>
          <p style={{ margin: '0.4rem 0 0' }}>
            You are expected to reach <strong>100% completion</strong> across the DS Refresher
            workbook before attending class (underpinned by the Pearson BTEC specification), and
            achieve a minimum <strong>80% pass mark</strong> on the Physical Intervention quiz. If
            you find any question unclear, speak with your tutor or instructor for guidance.
          </p>
        </div>

        <div className="req-table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Course Section / Topic</th>
                <th>Source Document</th>
                <th>Assessments Included</th>
                <th>Recommended Study Time</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>
                  <strong>Topic 1: Effective Search Procedures</strong>
                </td>
                <td>3a-Online DS Refresher study material (v1) &amp; 3b Test QA-V1</td>
                <td>Theory, 5 Short Questions, 5 MCQs</td>
                <td className="num-cell">30 minutes</td>
              </tr>
              <tr>
                <td>
                  <strong>Topic 2: Keeping Vulnerable People Safe</strong>
                </td>
                <td>3a-Online DS Refresher study material (v1) &amp; 3b Test QA-V1</td>
                <td>Theory, 10 Short Questions, 10 MCQs</td>
                <td className="num-cell">1 hour 50 minutes</td>
              </tr>
              <tr>
                <td>
                  <strong>Topic 3: Terror Threats &amp; Security Operative Role</strong>
                </td>
                <td>3a-Online DS Refresher study material (v1) &amp; 3b Test QA-V1</td>
                <td>Theory, 10 Short Questions, 10 MCQs</td>
                <td className="num-cell">1 hour 40 minutes</td>
              </tr>
              <tr>
                <td>
                  <strong>Topic 4: Safeguarding the Public from Spiking</strong>
                </td>
                <td>3a-Online DS Refresher study material (v1) &amp; 3b Test QA-V1</td>
                <td>Theory, 10 Short Questions, 10 MCQs</td>
                <td className="num-cell">45 minutes</td>
              </tr>
              <tr>
                <td>
                  <strong>Section 2: Physical Intervention in the Private Security Industry</strong>
                </td>
                <td>4a-Physical Intervention Study Guide-2026 &amp; 4b Quiz 2026</td>
                <td>Theory (LO1–LO5), 10 Short Questions, 20 MCQs (80% pass)</td>
                <td className="num-cell">5 hours</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      {/* 2. SECTION 1: DS REFRESHER */}
      <section
        id="sec-ds-refresher"
        className="major-section major-section--red"
        aria-labelledby="heading-ds-refresher"
      >
        <h2 id="heading-ds-refresher" className="major-heading major-heading--red">
          <span className="step-badge step-badge--red">2</span>2. Section 1: DS Refresher
        </h2>
        <p className="section-intro">
          This section covers the four Unit 1 DS Refresher topics (total recommended self-study: 4
          hours 45 minutes). For each topic, read the study notes, flip the key-term cards, complete
          the short-answer questions (using the clue flip cards if needed), and answer the
          multiple-choice test.
        </p>

        {dsTopics.map(renderTopicBlock)}
      </section>

      {/* 3. SECTION 2: PHYSICAL INTERVENTION */}
      <section
        id="sec-physical-intervention"
        className="major-section major-section--red"
        aria-labelledby="heading-pi"
      >
        <h2 id="heading-pi" className="major-heading major-heading--red">
          <span className="step-badge step-badge--red">3</span>3. Section 2: Physical Intervention
        </h2>
        <p className="section-intro">
          <strong>Physical Intervention in the Private Security Industry — Total Study hours: 5.</strong>{' '}
          Covers Learning Outcomes 1 to 5: legal and professional implications, medical risks (ABD,
          psychosis, and positional asphyxia), harm reduction, defensive skills, and non-pain
          compliant escorting. Passing mark for the 20-question quiz is <strong>80% (16/20)</strong>.
        </p>

        {piTopics.map(renderTopicBlock)}
      </section>

      {/* 4. DOWNLOAD PDF REPORT */}
      <section id="sec-pdf-report" className="major-section" aria-labelledby="heading-pdf-report">
        <h2 id="heading-pdf-report" className="major-heading">
          <span className="step-badge step-badge--amber">4</span>4. Progress Report
        </h2>
        <p className="section-intro">
          Review your live marked study report below. Downloading the webpage, HTML, or source code
          is disabled across this site.
        </p>

        <div className="btn-row">
          {settings.allowPdfReportExport ? (
            <button
              type="button"
              className="btn btn--amber"
              onClick={handleDownloadPdfReport}
            >
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                aria-hidden="true"
              >
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                <polyline points="7 10 12 15 17 10" />
                <line x1="12" y1="15" x2="12" y2="3" />
              </svg>
              Download PDF Report
            </button>
          ) : (
            <div className="inset inset--amber" style={{ marginBottom: 0 }}>
              <strong>PDF Report Download Restricted:</strong> Your administrator has disabled
              file downloads for this workbook. Your results remain visible in the live report
              preview below.
            </div>
          )}

          <button
            type="button"
            className="btn btn--secondary"
            onClick={() => setPreviewNonce((n) => n + 1)}
          >
            Refresh Report Preview
          </button>
        </div>

        {pdfNotice && (
          <div
            className={`inline-notice ${pdfNotice.type === 'success' ? 'inline-notice--success' : ''}`}
            role="status"
            aria-live="polite"
          >
            {pdfNotice.text}
          </div>
        )}

        <div className="report-preview-box" aria-live="polite">
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              justifyContent: 'space-between',
              alignItems: 'baseline',
              gap: 'var(--space-sm)',
              borderBottom: '2px solid var(--primary)',
              paddingBottom: 'var(--space-sm)',
            }}
          >
            <h3 style={{ margin: 0, color: 'var(--primary)' }}>Live Report Preview</h3>
            <span className="status-pill status-pill--amber">Verified Account Progress</span>
          </div>

          <div className="kpi-grid" style={{ marginTop: 'var(--space-md)' }}>
            <div className="kpi-card">
              <div className="kpi-label">Candidate Name</div>
              <div style={{ fontWeight: 800, fontSize: '1.1rem', marginTop: '0.25rem' }}>
                {appState.registration.fullName || '(Not entered yet)'}
              </div>
              <div className="kpi-sub">
                {appState.registration.collegeName || 'Mantec College UK'} ·{' '}
                {appState.registration.studyDate || '2026-12-10'}
              </div>
            </div>

            <div className="kpi-card kpi-card--amber">
              <div className="kpi-label">Overall Completion</div>
              <div className="kpi-value">{summary.overallPct}%</div>
              <div className="kpi-sub">
                {summary.readCount}/{summary.totalTopics} topics read ·{' '}
                {formatMinutes(summary.completedMinutes)} / {formatMinutes(summary.totalMinutes)}
              </div>
            </div>

            <div className="kpi-card">
              <div className="kpi-label">Overall MCQ Score</div>
              <div className="kpi-value">
                {summary.correctMcq} / {summary.totalMcq}
              </div>
              <div className="kpi-sub">
                {summary.mcqPct}% overall (DS: {summary.dsMcqPct}%, PI: {summary.piMcqPct}%)
              </div>
            </div>
          </div>

          <div className="report-block">
            <h4 style={{ margin: '0 0 0.5rem', color: 'var(--primary)' }}>
              a) Full Progress Report Breakdown
            </h4>
            <div className="req-table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Topic / Section</th>
                    <th>Theory Read</th>
                    <th>Short Questions</th>
                    <th>MCQ Score</th>
                    <th>Completion</th>
                  </tr>
                </thead>
                <tbody>
                  {summary.perTopic.map((p) => {
                    const tMcqPct = Math.round((p.mcqCorrect / p.mcqTotal) * 100);
                    return (
                      <tr key={p.topic.id}>
                        <td>
                          <strong>{p.topic.title}</strong>
                          <br />
                          <span className="field-hint">{p.topic.studyTimeLabel}</span>
                        </td>
                        <td>
                          {p.isRead ? (
                            <span className="badge-right">Read</span>
                          ) : (
                            <span className="badge-unanswered">Unread</span>
                          )}
                        </td>
                        <td className="num-cell">
                          {p.shortDone} / {p.shortTotal}
                        </td>
                        <td className="num-cell">
                          {p.mcqCorrect} / {p.mcqTotal} ({tMcqPct}%)
                        </td>
                        <td className="num-cell">
                          <strong>{p.topicPct}%</strong>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          <div className="report-block">
            <h4 style={{ margin: '0 0 0.5rem', color: 'var(--primary)' }}>
              b) Topics &amp; Sections Marked as Read
            </h4>
            {readTopicsList.length > 0 ? (
              <ul>
                {readTopicsList.map((p) => (
                  <li key={p.topic.id}>
                    <strong>{p.topic.title}</strong>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="field-hint">
                No topics have been marked as read yet. Click &quot;Mark as Read&quot; inside any
                topic above.
              </p>
            )}
          </div>

          <div className="report-block">
            <h4 style={{ margin: '0 0 0.5rem', color: 'var(--primary)' }}>
              c) Short-Answer Summary, Assessment &amp; Revision Guidance
            </h4>
            {summary.perTopic.map((p) => (
              <div key={p.topic.id} style={{ marginBottom: 'var(--space-lg)' }}>
                <h4 style={{ margin: '0 0 0.5rem', color: 'var(--primary)' }}>
                  {p.topic.title} ({p.shortDone}/{p.shortTotal} answered · {p.shortStrong} strong)
                </h4>
                {p.weakAreas.length > 0 ? (
                  <div className="inset inset--amber" style={{ marginBottom: 'var(--space-md)' }}>
                    <strong>Revision Advice for {p.topic.shortLabel}:</strong>{' '}
                    {p.weakAreas.join('; ')}.
                  </div>
                ) : (
                  <div
                    className="inset"
                    style={{
                      borderLeftColor: 'var(--positive)',
                      marginBottom: 'var(--space-md)',
                    }}
                  >
                    <strong>{p.topic.shortLabel}:</strong> Strong completion across theory, short
                    answers, and MCQs.
                  </div>
                )}

                {p.shortDetails.map((d) => (
                  <div
                    key={d.sq.id}
                    style={{
                      marginBottom: '0.75rem',
                      padding: '0.6rem',
                      background: 'var(--surface-container-low)',
                      borderLeft: `3px solid ${
                        d.assessment.status === 'strong' ? 'var(--positive)' : 'var(--amber-border)'
                      }`,
                    }}
                  >
                    <div style={{ fontWeight: 700 }}>{d.sq.prompt}</div>
                    <div style={{ margin: '0.25rem 0' }}>
                      <strong>Your answer:</strong>{' '}
                      {d.answer ? d.answer : <em>No answer entered yet.</em>}
                    </div>
                    <div style={{ fontSize: '0.9rem', color: 'var(--on-surface-variant)' }}>
                      <strong>Assessment:</strong> {d.assessment.commentary}
                    </div>
                  </div>
                ))}
              </div>
            ))}
          </div>

          <div className="report-block">
            <h4 style={{ margin: '0 0 0.5rem', color: 'var(--primary)' }}>
              d) Marked MCQ Results ({summary.correctMcq} / {summary.totalMcq} · {summary.mcqPct}%)
            </h4>
            <p className="field-hint">
              Section 1 (DS Refresher):{' '}
              <strong>
                {summary.dsMcqCorrect} / {summary.dsMcqTotal} ({summary.dsMcqPct}%)
              </strong>{' '}
              · Section 2 (Physical Intervention):{' '}
              <strong>
                {summary.piMcqCorrect} / {summary.piMcqTotal} ({summary.piMcqPct}%)
              </strong>{' '}
              —{' '}
              {summary.piMcqPct >= 80
                ? 'Meets 80% pass requirement'
                : '80% (16/20) required to pass'}
            </p>
            <div className="req-table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Topic</th>
                    <th>Question</th>
                    <th>Your Answer</th>
                    <th>Correct Answer</th>
                    <th>Result</th>
                  </tr>
                </thead>
                <tbody>
                  {summary.perTopic.flatMap((p) =>
                    p.mcqDetails.map((d) => {
                      let chosenText = '—';
                      if (d.answered && typeof d.chosenIdx === 'number') {
                        chosenText = `${OPT_LETTERS[d.chosenIdx]}. ${d.mq.options[d.chosenIdx]}`;
                      }
                      const correctText = `${OPT_LETTERS[d.mq.correctIndex]}. ${
                        d.mq.options[d.mq.correctIndex]
                      }`;
                      return (
                        <tr key={d.mq.id}>
                          <td>
                            <strong>{p.topic.shortLabel}</strong>
                          </td>
                          <td>{d.mq.question}</td>
                          <td>{chosenText}</td>
                          <td>{correctText}</td>
                          <td>
                            {!d.answered ? (
                              <span className="badge-unanswered">Unanswered</span>
                            ) : d.isRight ? (
                              <span className="badge-right">Right</span>
                            ) : (
                              <span className="badge-wrong">Wrong</span>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </section>

      {/* 5. PROGRESS DASHBOARD */}
      <section
        id="sec-progress-dashboard"
        className="major-section"
        aria-labelledby="heading-dashboard"
      >
        <h2 id="heading-dashboard" className="major-heading">
          <span className="step-badge">5</span>5. Progress Dashboard
        </h2>
        <p className="section-intro">
          Track your study completion across all five topics. Each topic tracks three components:
          Theory Marked as Read, Short-Answer Questions completed, and Multiple-Choice Questions
          answered.
        </p>

        <div className="kpi-grid">
          <div className="kpi-card">
            <div className="kpi-label">Overall Course Progress</div>
            <div className="kpi-value">{summary.overallPct}%</div>
            <div className="progress-track">
              <div
                className="progress-fill progress-fill--amber"
                style={{ width: `${summary.overallPct}%` }}
              />
            </div>
            <div className="kpi-sub">Combined across Topics 1–4 and Section 2</div>
          </div>

          <div className="kpi-card kpi-card--amber">
            <div className="kpi-label">Topics Marked as Read</div>
            <div className="kpi-value">
              {summary.readCount} / {summary.totalTopics}
            </div>
            <div className="kpi-sub">
              {formatMinutes(summary.completedMinutes)} logged of{' '}
              {formatMinutes(summary.totalMinutes)}
            </div>
          </div>

          <div className="kpi-card">
            <div className="kpi-label">Short-Answer Progress</div>
            <div className="kpi-value">
              {summary.answeredShort} / {summary.totalShort}
            </div>
            <div className="kpi-sub">
              {summary.strongShort} responses meet strong key-point coverage
            </div>
          </div>

          <div className="kpi-card kpi-card--amber">
            <div className="kpi-label">MCQ Marks &amp; Score</div>
            <div className="kpi-value">
              {summary.correctMcq} / {summary.totalMcq}
            </div>
            <div className="kpi-sub">
              {summary.mcqPct}% correct ({summary.answeredMcq} answered)
            </div>
          </div>
        </div>

        <h3 style={{ margin: '0 0 var(--space-md)', color: 'var(--primary)' }}>
          Per-Topic Activity &amp; Completion Tracker
        </h3>
        {summary.perTopic.map((p) => {
          const fillClass =
            p.topicPct >= 80
              ? 'progress-fill--green'
              : p.topicPct >= 40
                ? 'progress-fill--amber'
                : '';
          const tMcqPct = Math.round((p.mcqCorrect / p.mcqTotal) * 100);
          return (
            <div key={p.topic.id} className="dash-topic-row">
              <div className="dash-topic-head">
                <div>
                  <strong>{p.topic.title}</strong>
                  <span className="field-hint"> ({p.topic.studyTimeLabel})</span>
                </div>
                <div className="btn-row">
                  <span className={`status-pill ${p.isRead ? 'status-pill--done' : ''}`}>
                    {p.isRead ? 'Read' : 'Not Read'}
                  </span>
                  <span className="status-pill status-pill--amber">{p.topicPct}% Complete</span>
                  <a
                    className="nav-link"
                    style={{ minHeight: '36px', padding: '0.25rem 0.65rem', fontSize: '0.85rem' }}
                    href={`#topic-block-${p.topic.id}`}
                  >
                    Go to Topic
                  </a>
                </div>
              </div>
              <div
                className="progress-track"
                role="progressbar"
                aria-valuenow={p.topicPct}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label={`${p.topic.title} completion`}
              >
                <div className={`progress-fill ${fillClass}`} style={{ width: `${p.topicPct}%` }} />
              </div>
              <div className="dash-metrics">
                <span>
                  <strong>Theory Read:</strong> {p.isRead ? 'Completed' : 'Pending'}
                </span>
                <span>
                  <strong>Short Questions:</strong> {p.shortDone} / {p.shortTotal} answered
                </span>
                <span>
                  <strong>MCQs:</strong> {p.mcqDone} / {p.mcqTotal} answered ({p.mcqCorrect} correct,{' '}
                  {tMcqPct}%)
                </span>
              </div>
            </div>
          );
        })}

        <div className="btn-row" style={{ marginTop: 'var(--space-lg)' }}>
          <button type="button" className="btn btn--secondary" onClick={handleResetAll}>
            {resetArmed ? 'Click again to confirm reset' : 'Reset All Study Progress'}
          </button>
          {resetMsg && <span className="field-hint">{resetMsg}</span>}
        </div>
      </section>
    </>
  );
}
