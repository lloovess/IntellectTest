export enum UserRole {
  NONE = 'NONE',
  STUDENT = 'STUDENT',
  ADMIN = 'ADMIN'
}

export enum AppView {
  WELCOME = 'WELCOME',
  STUDENT_LOGIN = 'STUDENT_LOGIN',
  QUIZ = 'QUIZ',
  QUIZ_RESULT = 'QUIZ_RESULT',
  ADMIN_LOGIN = 'ADMIN_LOGIN',
  ADMIN_DASHBOARD = 'ADMIN_DASHBOARD'
}

export interface Question {
  id: string;
  factorA: number;
  factorB: number;
  correctAnswer: number;
}

export interface StudentResult {
  id: string;
  studentName: string;
  className: string;
  score: number;
  totalQuestions: number;
  timeTakenSeconds: number;
  date: string;
  answers: { questionId: string; userAnswer: number; isCorrect: boolean }[];
}

export interface QuizConfig {
  questionCount: number;
  minNumber: number;
  maxNumber: number;
  timeLimitMinutes: number;
  useAiGeneration: boolean;
  googleScriptUrl?: string; // URL of the deployed Google Apps Script Web App
}

export interface AppState {
  classes: string[];
  results: StudentResult[];
  config: QuizConfig;
  customQuestions: Question[]; // If admin imports or generates specific set
}