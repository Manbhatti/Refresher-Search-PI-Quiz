import type { TopicData } from '../types/study.ts';

export const COURSE_TOPICS_DATA: TopicData[] = [
  {
    id: 'effective-search',
    section: 'ds',
    shortLabel: 'DS Refresher',
    title: 'Effective and Proportionate Search',
    studyTimeLabel: '25 mins',
    studyMinutes: 25,
    studyCards: [
      {
        heading: 'Plan and explain',
        amber: false,
        html: '<p>Use only the search powers and policies that apply to the situation. Explain the reason for the search calmly and record the action taken.</p>',
      },
      {
        heading: 'Safety and dignity',
        amber: true,
        html: '<p>Search with due regard for safety, equality and dignity. Use an appropriate search location, explain what will happen, and seek consent where required.</p>',
      },
    ],
    flipTerms: [
      { term: 'Proportionate', def: 'The action is appropriate to the risk and no more intrusive than necessary.' },
      { term: 'Audit trail', def: 'Clear contemporaneous records support accountability and review.' },
    ],
    shortQuestions: [
      {
        id: 'search-1',
        prompt: 'What should you consider before conducting a search?',
        clue: 'Consider legal authority, risk, dignity, proportionality and recording.',
        concepts: [
          { label: 'authority', terms: ['authority', 'power', 'legal'] },
          { label: 'risk and safety', terms: ['risk', 'safety', 'safe'] },
          { label: 'dignity and proportionality', terms: ['dignity', 'proportion', 'appropriate'] },
        ],
        modelSummary: 'Confirm the authority and purpose, assess risk, act proportionately, protect dignity and record the search.',
      },
    ],
    mcqs: [
      {
        id: 'search-mcq-1',
        question: 'Which principle best describes a search that is no more intrusive than the situation requires?',
        options: ['Proportionality', 'Secrecy', 'Convenience', 'Maximum force'],
        correctIndex: 0,
        hint: 'Match the level of action to the risk.',
      },
      {
        id: 'search-mcq-2',
        question: 'What should be maintained throughout a search?',
        options: ['Silence', 'Dignity and safety', 'A fixed response', 'No documentation'],
        correctIndex: 1,
        hint: 'People should be treated respectfully and safely.',
      },
    ],
  },
  {
    id: 'physical-intervention',
    section: 'pi',
    shortLabel: 'Physical Intervention',
    title: 'Safe Physical Intervention',
    studyTimeLabel: '30 mins',
    studyMinutes: 30,
    studyCards: [
      {
        heading: 'Last resort',
        amber: true,
        html: '<p>Use physical intervention only when necessary, lawful and proportionate. Exhaust communication and de-escalation where safe and practical.</p>',
      },
      {
        heading: 'Post-intervention',
        amber: false,
        html: '<p>Monitor the person, offer immediate appropriate care, report the incident and ensure an accurate handover and review.</p>',
      },
    ],
    flipTerms: [
      { term: 'De-escalation', def: 'Using communication and behaviour to reduce tension and the likelihood of force.' },
      { term: 'Dynamic risk', def: 'An ongoing assessment of changing risks during an incident.' },
    ],
    shortQuestions: [
      {
        id: 'pi-1',
        prompt: 'Why should physical intervention be used only as a last resort?',
        clue: 'Consider risk of harm, proportionality and the duty to preserve dignity.',
        concepts: [
          { label: 'risk of harm', terms: ['harm', 'risk', 'injury'] },
          { label: 'last resort', terms: ['last resort', 'necessary', 'alternatives'] },
          { label: 'proportionate', terms: ['proportion', 'reasonable', 'minimum'] },
        ],
        modelSummary: 'Physical intervention carries risk and should follow lower-risk alternatives whenever necessary, proportionate and lawful.',
      },
    ],
    mcqs: [
      {
        id: 'pi-mcq-1',
        question: 'Which approach should be considered before physical intervention?',
        options: ['Communication and de-escalation', 'Withholding information', 'Immediate restraint', 'Ignoring the warning signs'],
        correctIndex: 0,
        hint: 'Reduce tension before escalating action.',
      },
      {
        id: 'pi-mcq-2',
        question: 'What is required after an intervention?',
        options: ['No further action', 'Monitoring and incident reporting', 'Removing all witnesses', 'Ignoring discomfort'],
        correctIndex: 1,
        hint: 'The person and the incident need continuing attention.',
      },
    ],
  },
];
