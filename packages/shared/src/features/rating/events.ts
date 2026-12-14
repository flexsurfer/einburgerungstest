import { appIds } from "../../app/uklad/catalog.js";
import type { AppContracts } from "../../app/uklad/contracts.js";
import type { AppModule } from "../../app/uklad/register.js";
import { selectTestResult } from "../test-session/review.js";

const REMINDER_DELAY_MS = 14 * 24 * 60 * 60 * 1_000;

function hasStudyHistory(state: AppContracts["state"]) {
  return (
    state.practiceGlobalIndex !== null ||
    state.practiceLearnGlobalIndex !== null ||
    state.practiceFavorites.length > 0 ||
    Object.keys(state.practiceUserAnswers).length > 0 ||
    Object.keys(state.practiceMistakes).length > 0
  );
}

export const registerRatingEvents: AppModule = (registrar) => {
  registrar.regEvent(
    appIds.events.ratingHomeShown,
    ({ draftState, coeffects: { now } }) => {
      const history = draftState.ratingHistory;
      if (
        history === "done" ||
        draftState.ratingPromptVisible ||
        draftState.ratingStoreOpening ||
        !draftState.questionsLoaded ||
        draftState.preferencesSelectedLand === null ||
        draftState.navigationActiveScreen !== "home" ||
        draftState.navigationExamSetupVisible ||
        draftState.navigationQuestionPickerVisible ||
        draftState.testSessionStatus === "in-progress"
      )
        return;

      // Only a first launch with pre-existing study data is an upgrade.
      // Mark a fresh install before its first answers can look like old data.
      if (history === null && !hasStudyHistory(draftState)) {
        draftState.ratingHistory = "waiting";
        return;
      }
      if (
        history === "waiting" &&
        draftState.testSessionPassedCount < 2 &&
        Object.keys(draftState.practiceUserAnswers).length < 50
      )
        return;
      if (history && typeof history === "object" && now < history.remindAt)
        return;

      // Even if a reminder is due, skip the return from a failed exam.
      if (
        draftState.testSessionStatus === "completed" &&
        !selectTestResult(
          draftState.testSessionQuestions,
          draftState.testSessionAnswers,
        ).passed
      )
        return;

      // Count the presentation even if the app is killed with the sheet open.
      draftState.ratingPromptVisible = true;
      draftState.ratingHistory =
        history && typeof history === "object"
          ? "done"
          : { remindAt: now + REMINDER_DELAY_MS };
    },
    { coeffects: { now: appIds.coeffects.systemNow } },
  );

  registrar.regEvent(appIds.events.ratingPromptDismissed, ({ draftState }) => {
    draftState.ratingPromptVisible = false;
  });

  registrar.regEvent(appIds.events.ratingStoreRequested, ({ draftState }) => {
    if (draftState.ratingStoreOpening) return;
    draftState.ratingStoreOpening = true;
    return [
      [
        appIds.effects.ratingOpenStore,
        { language: draftState.preferencesSelectedLanguage },
      ],
    ];
  });

  registrar.regEvent(
    appIds.events.ratingStoreFinished,
    ({ draftState }, opened) => {
      draftState.ratingStoreOpening = false;
      if (!opened) return;
      draftState.ratingPromptVisible = false;
      draftState.ratingHistory = "done";
    },
  );
};
