export type UserRole = 'admin' | 'learner';

export interface PublicUser {
  id: string;
  username: string;
  role: UserRole;
  fullName: string;
  collegeName: string;
  active: boolean;
  createdAt: string;
  lastLoginAt: string | null;
  progressSummary?: {
    overallPct: number;
    readCount: number;
    totalTopics: number;
    correctMcq: number;
    totalMcq: number;
  };
}

export interface ProtectionSettings {
  allowPdfReportExport: boolean;
  restrictCopyAndSource: boolean;
}

export interface StudyCardItem {
  heading: string;
  amber: boolean;
  html: string;
}

export interface FlipTermItem {
  term: string;
  def: string;
}

export interface ShortQuestionConcept {
  label: string;
  terms: string[];
}

export interface ShortQuestionItem {
  id: string;
  prompt: string;
  clue: string;
  concepts: ShortQuestionConcept[];
  modelSummary: string;
}

export interface McqItem {
  id: string;
  question: string;
  options: string[];
  correctIndex: number;
  hint: string;
}

export interface TopicData {
  id: string;
  section: 'ds' | 'pi';
  shortLabel: string;
  title: string;
  studyTimeLabel: string;
  studyMinutes: number;
  studyCards: StudyCardItem[];
  flipTerms: FlipTermItem[];
  shortQuestions: ShortQuestionItem[];
  mcqs: McqItem[];
}

export interface RegistrationState {
  fullName: string;
  collegeName: string;
  studyDate: string;
  declarationSigned: boolean;
}

export interface StudyProgressState {
  registration: RegistrationState;
  readTopics: Record<string, boolean>;
  shortAnswers: Record<string, string>;
  mcqAnswers: Record<string, number>;
}

export interface AuthStatusResponse {
  needsAdminSetup: boolean;
  envAdminConfigured: boolean;
}
