import { stateKeys } from "../../app/uklad/catalog.js";
import type {
  Question,
  TestUsedQuestions,
  TestSessionReviewFilter,
  UserAnswers,
} from "../../app/uklad/contracts.js";

export function createExamAttemptState() {
  return {
    [stateKeys.testSessionQuestions]: [] as Question[],
    [stateKeys.testSessionAnswers]: {} as UserAnswers,
    [stateKeys.testSessionStatus]: "idle" as const,
    [stateKeys.testSessionEndsAt]: null as number | null,
    [stateKeys.testSessionFinishReason]: null,
    [stateKeys.testSessionExitPromptVisible]: false,
    [stateKeys.testSessionReviewVisible]: false,
    [stateKeys.testSessionReviewFilter]: "all" as TestSessionReviewFilter,
    [stateKeys.testSessionReviewQuestionIndex]: 0,
  } as const;
}

export function createTestSessionState() {
  return {
    ...createExamAttemptState(),
    [stateKeys.testSessionUsedQuestions]: {} as TestUsedQuestions,
    [stateKeys.testSessionPassedCount]: 0,
  };
}
