import type { UkladContracts } from "@ukladjs/core/vanilla";
import { appIds, stateKeys } from "./catalog.js";

export type Theme = "light" | "dark";
export type ThemePreference = Theme | "system";
export const LANGUAGES = {
  en: "English",
  de: "Deutsch",
  ru: "Русский",
  uk: "Українська",
  tr: "Türkçe",
  ar: "العربية",
} as const;
export type AppLanguage = keyof typeof LANGUAGES;
export type ColorScheme = Theme | null;
export type ScrollMode = "auto" | "smooth";
export type HttpMethod = "GET" | "POST" | "PUT" | "DELETE";
export type DataKind = "questions";
export type CategorySelection = string | null;
export type NavigationScreen = "settings" | "home" | "questions";
export type QuestionLayout = "card" | "grid";
export interface NavigationRoute {
  screen:
    | "home"
    | "settings"
    | "learn"
    | "practice"
    | "favorites"
    | "mistakes"
    | "exam";
  category?: string;
  /** Stable, one-based catalogue number, not an index in a filtered list. */
  question?: number;
  language?: AppLanguage;
}
export type AppError = string | null;

/** Missing on the first launch of a version that supports rating requests. */
export type RatingHistory = null | "waiting" | { remindAt: number } | "done";

export const FEDERAL_LANDS = [
  "Baden-Württemberg",
  "Bayern",
  "Berlin",
  "Brandenburg",
  "Bremen",
  "Hamburg",
  "Hessen",
  "Mecklenburg-Vorpommern",
  "Niedersachsen",
  "Nordrhein-Westfalen",
  "Rheinland-Pfalz",
  "Saarland",
  "Sachsen",
  "Sachsen-Anhalt",
  "Schleswig-Holstein",
  "Thüringen",
] as const;

export type FederalLand = (typeof FEDERAL_LANDS)[number];

export interface QuestionImage {
  url: string;
  text?: string;
}

export interface QuestionTranslation {
  question?: string;
  answers?: string[];
  explanation?: string;
}

export interface QuestionInput {
  id?: number;
  question: string;
  category: string;
  correct: number;
  answers: string[];
  img?: QuestionImage;
  explanation?: string;
  ru?: QuestionTranslation;
  uk?: QuestionTranslation;
  en?: QuestionTranslation;
  ar?: QuestionTranslation;
  tr?: QuestionTranslation;
}

export interface Question extends QuestionInput {
  globalIndex: number;
}

export type UserAnswers = Record<number, number>;
/**
 * Ordered incorrect answer indexes for practice and submitted exam attempts.
 * An empty entry records an explicit removal and suppresses legacy inference.
 */
export type PracticeMistakes = Record<number, number[]>;
export type Favorites = number[];
export type TestUsedQuestions = Record<string, Record<string, boolean>>;
export type TestSessionStatus = "idle" | "in-progress" | "completed";
export type TestSessionFinishReason = "finished" | "time-expired";
export type TestSessionAnswerStatus = "correct" | "incorrect" | "unanswered";
export type TestSessionReviewFilter = "all" | TestSessionAnswerStatus;

export interface TestSessionReviewItem {
  question: Question;
  /** Original zero-based position in the submitted exam, even when filtered. */
  questionIndex: number;
  answerIndex: number | null;
  status: TestSessionAnswerStatus;
}

export interface TestSessionReview {
  items: TestSessionReviewItem[];
  current: TestSessionReviewItem | null;
  /** Zero-based position within the active filter; -1 for an empty filter. */
  position: number;
}

export interface TestSessionResult {
  correct: number;
  incorrect: number;
  unanswered: number;
  answered: number;
  total: number;
  requiredCorrect: number;
  passed: boolean;
}

export interface CategoryGroup {
  title: string;
  items: Array<[category: string, count: number]>;
}

export interface Statistics {
  correct: number;
  incorrect: number;
  totalAnswered: number;
  totalVisible: number;
  accuracy: string | number;
  passed: boolean;
}

export interface PracticeOverview {
  correct: number;
  incorrect: number;
  totalAnswered: number;
  totalQuestions: number;
  remaining: number;
  accuracy: number;
  progress: number;
}

export interface PracticeMistakeSummary {
  totalAttempts: number;
  answerCounts: Record<number, number>;
}

export interface CategoryProgress {
  answered: number;
  total: number;
  progress: number;
}

export type PracticeCategoryProgress = Record<string, CategoryProgress>;

export interface QuestionPickerEntry {
  number: number;
  filteredIndex: number;
  isAnswered: boolean;
  isCorrect: boolean;
}

export interface QuestionPickerItem extends QuestionPickerEntry {
  key: number;
  className: string;
  ariaLabel: string;
  indicatorClass: string;
  isSelected: boolean;
}

export interface AppContracts extends UkladContracts {
  readonly state: {
    [stateKeys.uiShowAnswers]: boolean;

    [stateKeys.preferencesSelectedLanguage]: AppLanguage;
    [stateKeys.preferencesSelectedLand]: FederalLand | null;
    [stateKeys.preferencesLandPromptDismissed]: boolean;
    [stateKeys.preferencesTheme]: Theme;
    [stateKeys.preferencesUseSystemTheme]: boolean;

    [stateKeys.ratingHistory]: RatingHistory;
    [stateKeys.ratingPromptVisible]: boolean;
    [stateKeys.ratingStoreOpening]: boolean;

    [stateKeys.questionsItems]: Question[];
    [stateKeys.questionsCategories]: CategoryGroup[];
    [stateKeys.questionsLoading]: boolean;
    [stateKeys.questionsLoaded]: boolean;
    [stateKeys.questionsError]: AppError;

    [stateKeys.practiceUserAnswers]: UserAnswers;
    [stateKeys.practiceMistakes]: PracticeMistakes;
    [stateKeys.practiceFavorites]: Favorites;
    [stateKeys.practiceGlobalIndex]: number | null;
    [stateKeys.practiceLearnGlobalIndex]: number | null;

    [stateKeys.testSessionQuestions]: Question[];
    [stateKeys.testSessionAnswers]: UserAnswers;
    [stateKeys.testSessionUsedQuestions]: TestUsedQuestions;
    [stateKeys.testSessionPassedCount]: number;
    [stateKeys.testSessionStatus]: TestSessionStatus;
    [stateKeys.testSessionEndsAt]: number | null;
    [stateKeys.testSessionFinishReason]: TestSessionFinishReason | null;
    [stateKeys.testSessionExitPromptVisible]: boolean;
    [stateKeys.testSessionReviewVisible]: boolean;
    [stateKeys.testSessionReviewFilter]: TestSessionReviewFilter;
    [stateKeys.testSessionReviewQuestionIndex]: number;

    [stateKeys.navigationSelectedCategory]: CategorySelection;
    [stateKeys.navigationCurrentQuestionIndex]: number;
    [stateKeys.navigationQuestionLayout]: QuestionLayout;
    [stateKeys.navigationQuestionPickerVisible]: boolean;
    [stateKeys.navigationExamSetupVisible]: boolean;
    [stateKeys.navigationActiveScreen]: NavigationScreen;
    [stateKeys.navigationIsLearnMode]: boolean;
  };

  readonly events: {
    [appIds.events.appInitialize]: [];

    [appIds.events.uiShowAnswersToggled]: [];
    [appIds.events.navigationCategorySelected]: [category: CategorySelection];
    [appIds.events.navigationLearnOpened]: [];
    [appIds.events.navigationHomeRequested]: [];
    [appIds.events.navigationHomeOpened]: [];
    [appIds.events.navigationSettingsOpened]: [];
    [appIds.events.navigationPracticeResumed]: [];
    [appIds.events.navigationExamClosed]: [];
    [appIds.events.navigationExamExitDecided]: [leave: boolean];
    [appIds.events.navigationRouteOpened]: [
      route: NavigationRoute,
      replace?: boolean,
    ];
    [appIds.events.preferencesLanguageSelected]: [language: AppLanguage];
    [appIds.events.preferencesLandSelected]: [land: FederalLand];
    [appIds.events.preferencesLandPromptDismissed]: [];
    [appIds.events.preferencesThemeSelected]: [theme: ThemePreference];
    [appIds.events.preferencesThemeToggled]: [];
    [appIds.events.uiScrollToTop]: [behavior?: ScrollMode];
    [appIds.events.uiBodyOverflowSet]: [value: string];

    [appIds.events.ratingHomeShown]: [];
    [appIds.events.ratingPromptDismissed]: [];
    [appIds.events.ratingStoreRequested]: [];
    [appIds.events.ratingStoreFinished]: [opened: boolean];

    [appIds.events.questionsFetchRequested]: [];
    [appIds.events.questionsFetchSucceeded]: [questions: QuestionInput[]];
    [appIds.events.questionsFetchFailed]: [error: AppError];

    [appIds.events.practiceQuestionAnswered]: [
      questionIndex: number,
      answerIndex: number,
    ];
    [appIds.events.practiceLegacyMistakesMigrated]: [];
    [appIds.events.practiceMistakeRemoved]: [questionIndex: number];
    [appIds.events.practiceFavoriteToggled]: [questionIndex: number];
    [appIds.events.practiceAnswersCleared]: [];
    [appIds.events.practiceClearAnswersRequested]: [];
    [appIds.events.preferencesSystemThemeChanged]: [scheme: ColorScheme];
    [appIds.events.practiceQuestionAnswerCleared]: [questionIndex: number];

    [appIds.events.testSessionStarted]: [];
    [appIds.events.testSessionAnswerSelected]: [
      questionIndex: number,
      answerIndex: number,
    ];
    [appIds.events.testSessionFinished]: [
      reason: TestSessionFinishReason,
      expectedDeadline?: number,
    ];
    [appIds.events.testSessionReviewOpened]: [filter?: TestSessionReviewFilter];
    [appIds.events.testSessionReviewClosed]: [];
    [appIds.events.testSessionReviewFilterSelected]: [
      filter: TestSessionReviewFilter,
    ];
    [appIds.events.testSessionReviewQuestionSelected]: [
      questionIndex: number,
      filter?: TestSessionReviewFilter,
    ];
    [appIds.events.testSessionReviewStepped]: [direction: -1 | 1];

    [appIds.events.navigationQuestionSelected]: [
      questionIndex: number,
      options?: { keepPickerOpen: boolean },
    ];
    [appIds.events.navigationNext]: [];
    [appIds.events.navigationPrevious]: [];
    [appIds.events.navigationQuestionPickerShown]: [show: boolean];
    [appIds.events.navigationQuestionLayoutSelected]: [layout: QuestionLayout];
  };

  readonly effects: {
    [appIds.effects.navigationRouteChanged]: {
      route: NavigationRoute;
      history: "push" | "replace" | "restore" | "dismiss";
    };
    [appIds.effects.testSessionSetDeadline]: number | null;
    [appIds.effects.dataFetch]: {
      dataType: DataKind;
      url?: string;
      method?: HttpMethod;
    };
    [appIds.effects.dataLoadLocal]: { dataType: DataKind };
    [appIds.effects.uiScrollToTop]: { behavior?: ScrollMode };
    [appIds.effects.uiConfirmClear]: { language: AppLanguage };
    [appIds.effects.ratingOpenStore]: { language: AppLanguage };
    [appIds.effects.uiSetBodyTheme]: { theme: Theme };
    [appIds.effects.uiSetBodyOverflow]: { value: string };
  };

  readonly coeffects: {
    [appIds.coeffects.systemColorScheme]: { arg: void; value: ColorScheme };
    [appIds.coeffects.systemRandom]: { arg: void; value: () => number };
    [appIds.coeffects.systemNow]: { arg: void; value: number };
  };

  readonly subscriptions: {
    [appIds.subscriptions.uiShowAnswers]: { params: []; result: boolean };
    [appIds.subscriptions.ratingPromptVisible]: { params: []; result: boolean };
    [appIds.subscriptions.ratingStoreOpening]: { params: []; result: boolean };

    [appIds.subscriptions.navigationSelectedCategory]: {
      params: [];
      result: CategorySelection;
    };
    [appIds.subscriptions.navigationCurrentQuestionIndex]: {
      params: [];
      result: number;
    };
    [appIds.subscriptions.navigationQuestionLayout]: {
      params: [];
      result: QuestionLayout;
    };
    [appIds.subscriptions.navigationQuestionPickerVisible]: {
      params: [];
      result: boolean;
    };
    [appIds.subscriptions.navigationExamSetupVisible]: {
      params: [];
      result: boolean;
    };
    [appIds.subscriptions.navigationActiveScreen]: {
      params: [];
      result: NavigationScreen;
    };

    [appIds.subscriptions.questionsItems]: { params: []; result: Question[] };
    [appIds.subscriptions.questionsLoaded]: { params: []; result: boolean };
    [appIds.subscriptions.questionsLoading]: { params: []; result: boolean };
    [appIds.subscriptions.questionsCategories]: {
      params: [];
      result: CategoryGroup[];
    };
    [appIds.subscriptions.questionsError]: { params: []; result: AppError };

    [appIds.subscriptions.preferencesSelectedLanguage]: {
      params: [];
      result: AppLanguage;
    };
    [appIds.subscriptions.preferencesSelectedLand]: {
      params: [];
      result: FederalLand | null;
    };
    [appIds.subscriptions.preferencesLandPromptDismissed]: {
      params: [];
      result: boolean;
    };
    [appIds.subscriptions.preferencesTheme]: { params: []; result: Theme };
    [appIds.subscriptions.preferencesUseSystemTheme]: {
      params: [];
      result: boolean;
    };
    [appIds.subscriptions.preferencesThemeSelection]: {
      params: [];
      result: ThemePreference;
    };

    [appIds.subscriptions.practiceUserAnswers]: {
      params: [];
      result: UserAnswers;
    };
    [appIds.subscriptions.practiceMistakes]: {
      params: [];
      result: PracticeMistakes;
    };
    [appIds.subscriptions.practiceFavorites]: { params: []; result: Favorites };
    [appIds.subscriptions.practiceGlobalIndex]: {
      params: [];
      result: number | null;
    };
    [appIds.subscriptions.practiceLearnGlobalIndex]: {
      params: [];
      result: number | null;
    };
    [appIds.subscriptions.testSessionQuestions]: {
      params: [];
      result: Question[];
    };
    [appIds.subscriptions.testSessionAnswers]: {
      params: [];
      result: UserAnswers;
    };
    [appIds.subscriptions.testSessionStatus]: {
      params: [];
      result: TestSessionStatus;
    };
    [appIds.subscriptions.testSessionEndsAt]: {
      params: [];
      result: number | null;
    };
    [appIds.subscriptions.testSessionFinishReason]: {
      params: [];
      result: TestSessionFinishReason | null;
    };
    [appIds.subscriptions.testSessionResult]: {
      params: [];
      result: TestSessionResult;
    };
    [appIds.subscriptions.testSessionExitPromptVisible]: {
      params: [];
      result: boolean;
    };
    [appIds.subscriptions.testSessionReviewVisible]: {
      params: [];
      result: boolean;
    };
    [appIds.subscriptions.testSessionReviewFilter]: {
      params: [];
      result: TestSessionReviewFilter;
    };
    [appIds.subscriptions.testSessionReviewQuestionIndex]: {
      params: [];
      result: number;
    };
    [appIds.subscriptions.testSessionReviewItems]: {
      params: [];
      result: TestSessionReviewItem[];
    };
    [appIds.subscriptions.testSessionReviewPreview]: {
      params: [filter: TestSessionReviewFilter];
      result: TestSessionReviewItem[];
    };
    [appIds.subscriptions.testSessionReview]: {
      params: [];
      result: TestSessionReview;
    };

    [appIds.subscriptions.practiceFavoriteCount]: {
      params: [];
      result: number;
    };
    [appIds.subscriptions.practiceWrongCount]: { params: []; result: number };
    [appIds.subscriptions.practiceFilteredQuestions]: {
      params: [];
      result: Question[];
    };
    [appIds.subscriptions.practiceFilteredQuestionsCount]: {
      params: [];
      result: number;
    };
    [appIds.subscriptions.practiceUserAnswerByQuestionIndex]: {
      params: [questionIndex: number];
      result: number | undefined;
    };
    [appIds.subscriptions.practiceMistakeSummaryByQuestionIndex]: {
      params: [questionIndex: number];
      result: PracticeMistakeSummary;
    };
    [appIds.subscriptions.practiceIsFavoriteByGlobalIndex]: {
      params: [globalIndex: number];
      result: boolean;
    };
    [appIds.subscriptions.practiceStatistics]: {
      params: [];
      result: Statistics;
    };
    [appIds.subscriptions.practiceOverview]: {
      params: [];
      result: PracticeOverview;
    };
    [appIds.subscriptions.practiceCategoryProgress]: {
      params: [];
      result: PracticeCategoryProgress;
    };
    [appIds.subscriptions.navigationSelectedCategoryCount]: {
      params: [];
      result: number;
    };
    [appIds.subscriptions.navigationCurrentQuestion]: {
      params: [];
      result: Question | null;
    };
    [appIds.subscriptions.navigationQuestionPickerEntries]: {
      params: [];
      result: QuestionPickerEntry[];
    };
    [appIds.subscriptions.navigationQuestionPickerGrid]: {
      params: [];
      result: { entries: QuestionPickerEntry[]; currentIndex: number };
    };
    [appIds.subscriptions.navigationQuestionPickerItems]: {
      params: [];
      result: QuestionPickerItem[];
    };
    [appIds.subscriptions.navigationIsLearnMode]: {
      params: [];
      result: boolean;
    };
    [appIds.subscriptions.navigationIsTestMode]: {
      params: [];
      result: boolean;
    };
  };
}
