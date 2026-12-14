import type { AppModule } from "../../app/uklad/register.js";
import { appIds, stateKeys } from "../../app/uklad/catalog.js";
import type { AppContracts } from "../../app/uklad/contracts.js";
import { migrateLegacyPracticeMistakes } from "./migration.js";
import { navigationEffect } from "../navigation/route.js";
import { selectPracticeQuestions } from "./selection.js";

// Grid actions can remove a different question. Use the displayed order
// before removal, which can differ from the order bookmarks were added.
function adjustCursorBeforeRemoval(
  state: AppContracts["state"],
  globalIndex: number,
) {
  const current = state.navigationCurrentQuestionIndex;
  if (current === 0) return;
  const removed = selectPracticeQuestions(state).findIndex(
    (question) => question.globalIndex === globalIndex,
  );
  if (removed >= 0 && removed <= current)
    state.navigationCurrentQuestionIndex = current - 1;
}

export const registerPracticeEvents: AppModule = (registrar) => {
  registrar.regEvent(
    appIds.events.practiceLegacyMistakesMigrated,
    ({ draftState }) => {
      migrateLegacyPracticeMistakes(draftState);
    },
  );

  registrar.regEvent(
    appIds.events.practiceQuestionAnswered,
    ({ draftState }, questionIndex, answerIndex) => {
      if (draftState[stateKeys.navigationSelectedCategory] === "test") {
        draftState[stateKeys.testSessionAnswers][questionIndex] = answerIndex;
        return;
      }

      draftState[stateKeys.practiceUserAnswers][questionIndex] = answerIndex;

      const question = draftState[stateKeys.questionsItems].find(
        (item) => item.globalIndex === questionIndex,
      );
      if (question !== undefined && answerIndex !== question.correct) {
        const attempts = draftState[stateKeys.practiceMistakes][questionIndex];
        if (attempts === undefined) {
          draftState[stateKeys.practiceMistakes][questionIndex] = [answerIndex];
        } else {
          attempts.push(answerIndex);
        }
      }
    },
  );

  registrar.regEvent(
    appIds.events.practiceMistakeRemoved,
    ({ draftState }, questionIndex) => {
      const reviewing = draftState.navigationSelectedCategory === "wrong";
      if (reviewing) adjustCursorBeforeRemoval(draftState, questionIndex);

      // Keep the latest answer/progress independent. The empty history is a
      // durable tombstone so the startup migration does not add it back.
      draftState[stateKeys.practiceMistakes][questionIndex] = [];

      if (reviewing) return [navigationEffect(draftState, "replace")];
    },
  );

  registrar.regEvent(
    appIds.events.practiceFavoriteToggled,
    ({ draftState }, questionIndex) => {
      const favorites = draftState[stateKeys.practiceFavorites];
      const favoriteIndex = favorites.indexOf(questionIndex);

      if (favoriteIndex === -1) {
        favorites.push(questionIndex);
        return;
      }

      const viewingFavorites =
        draftState.navigationSelectedCategory === "favorites";
      if (viewingFavorites)
        adjustCursorBeforeRemoval(draftState, questionIndex);
      favorites.splice(favoriteIndex, 1);
      if (viewingFavorites) return [navigationEffect(draftState, "replace")];
    },
  );

  registrar.regEvent(appIds.events.practiceAnswersCleared, ({ draftState }) => {
    draftState[stateKeys.practiceUserAnswers] = {};
    draftState[stateKeys.practiceMistakes] = {};
    draftState[stateKeys.practiceGlobalIndex] = null;
    draftState[stateKeys.practiceLearnGlobalIndex] = null;
    draftState.testSessionPassedCount = 0;
    if (draftState[stateKeys.navigationSelectedCategory] === null) {
      draftState[stateKeys.navigationCurrentQuestionIndex] = 0;
    }
    return [navigationEffect(draftState, "replace")];
  });

  registrar.regEvent(
    appIds.events.practiceClearAnswersRequested,
    ({ draftState }) => {
      return [
        [
          appIds.effects.uiConfirmClear,
          {
            language: draftState[stateKeys.preferencesSelectedLanguage],
          },
        ],
      ];
    },
  );

  registrar.regEvent(
    appIds.events.practiceQuestionAnswerCleared,
    ({ draftState }, questionIndex) => {
      if (draftState[stateKeys.navigationSelectedCategory] === "test") {
        delete draftState[stateKeys.testSessionAnswers][questionIndex];
        return;
      }

      delete draftState[stateKeys.practiceUserAnswers][questionIndex];
    },
  );
};
