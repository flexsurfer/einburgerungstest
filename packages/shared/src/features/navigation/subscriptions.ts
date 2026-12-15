import type { AppModule } from "../../app/uklad/register.js";
import { appIds, stateKeys } from "../../app/uklad/catalog.js";
import { selectWrongAnswerAttempts } from "../practice/selection.js";

export const registerNavigationSubscriptions: AppModule = (registrar) => {
  registrar.regRootSub(
    appIds.subscriptions.navigationSelectedCategory,
    stateKeys.navigationSelectedCategory,
  );
  registrar.regRootSub(
    appIds.subscriptions.navigationCurrentQuestionIndex,
    stateKeys.navigationCurrentQuestionIndex,
  );
  registrar.regRootSub(
    appIds.subscriptions.navigationQuestionLayout,
    stateKeys.navigationQuestionLayout,
  );
  registrar.regRootSub(
    appIds.subscriptions.navigationQuestionPickerVisible,
    stateKeys.navigationQuestionPickerVisible,
  );
  registrar.regRootSub(
    appIds.subscriptions.navigationExamSetupVisible,
    stateKeys.navigationExamSetupVisible,
  );
  registrar.regRootSub(
    appIds.subscriptions.navigationActiveScreen,
    stateKeys.navigationActiveScreen,
  );
  registrar.regRootSub(
    appIds.subscriptions.navigationIsLearnMode,
    stateKeys.navigationIsLearnMode,
  );

  registrar.regSub(
    appIds.subscriptions.navigationSelectedCategoryCount,
    () => [
      [appIds.subscriptions.navigationSelectedCategory],
      [appIds.subscriptions.questionsCategories],
    ],
    ([selectedCategory, categories]) => {
      if (
        selectedCategory &&
        selectedCategory !== "favorites" &&
        selectedCategory !== "wrong"
      ) {
        for (const group of categories) {
          const found = group.items.find(
            ([category]) => category === selectedCategory,
          );
          if (found) return found[1];
        }
      }
      return 0;
    },
  );

  registrar.regSub(
    appIds.subscriptions.navigationCurrentQuestion,
    () => [
      [appIds.subscriptions.practiceFilteredQuestions],
      [appIds.subscriptions.navigationCurrentQuestionIndex],
      [appIds.subscriptions.practiceGlobalIndex],
      [appIds.subscriptions.practiceLearnGlobalIndex],
      [appIds.subscriptions.navigationSelectedCategory],
      [appIds.subscriptions.navigationIsLearnMode],
    ],
    ([
      filteredQuestions,
      currentQuestionIndex,
      practiceGlobalIndex,
      practiceLearnGlobalIndex,
      selectedCategory,
      isLearnMode,
    ]) => {
      if (filteredQuestions.length === 0) return null;
      const savedGlobalIndex = isLearnMode
        ? practiceLearnGlobalIndex
        : practiceGlobalIndex;
      if (selectedCategory === null && savedGlobalIndex !== null) {
        const savedQuestion = filteredQuestions.find(
          (question) => question.globalIndex === savedGlobalIndex,
        );
        if (savedQuestion) return savedQuestion;
      }
      const index = Math.max(
        0,
        Math.min(currentQuestionIndex || 0, filteredQuestions.length - 1),
      );
      return filteredQuestions[index];
    },
  );

  // Keep the entries stable when only the current question changes.
  registrar.regSub(
    appIds.subscriptions.navigationQuestionPickerEntries,
    () => [
      [appIds.subscriptions.practiceFilteredQuestions],
      [appIds.subscriptions.practiceUserAnswers],
      [appIds.subscriptions.practiceMistakes],
      [appIds.subscriptions.testSessionAnswers],
      [appIds.subscriptions.navigationSelectedCategory],
    ],
    ([questions, userAnswers, mistakes, testAnswers, selectedCategory]) =>
      questions.map((question, index) => {
        const answer =
          selectedCategory === "test"
            ? testAnswers[question.globalIndex]
            : userAnswers[question.globalIndex];
        const isMistake =
          selectedCategory === "wrong" &&
          selectWrongAnswerAttempts(question, mistakes).length > 0;
        const isAnswered = answer !== undefined || isMistake;
        const isCorrect =
          !isMistake && answer !== undefined && answer === question.correct;
        return {
          number: question.globalIndex,
          filteredIndex: index,
          isAnswered,
          isCorrect,
        };
      }),
  );

  registrar.regSub(
    appIds.subscriptions.navigationQuestionPickerGrid,
    () => [
      [appIds.subscriptions.navigationQuestionPickerEntries],
      [appIds.subscriptions.navigationCurrentQuestionIndex],
    ],
    ([entries, currentIndex]) => ({ entries, currentIndex }),
  );

  registrar.regSub(
    appIds.subscriptions.navigationQuestionPickerItems,
    () => [[appIds.subscriptions.navigationQuestionPickerGrid]],
    ([{ entries, currentIndex }]) =>
      entries.map((entry) => {
        const { filteredIndex, isAnswered, isCorrect } = entry;
        const isSelected = filteredIndex === currentIndex;
        let className = "question-picker-item";
        if (isSelected) className += " selected";
        if (isAnswered) className += isCorrect ? " correct" : " incorrect";

        return {
          ...entry,
          key: entry.number,
          className,
          ariaLabel: `Question ${filteredIndex + 1}${
            isAnswered ? (isCorrect ? " (correct)" : " (incorrect)") : ""
          }`,
          indicatorClass: `answer-indicator ${
            isCorrect ? "correct" : "incorrect"
          }`,
          isSelected,
        };
      }),
  );

  registrar.regSub(
    appIds.subscriptions.navigationIsTestMode,
    () => [[appIds.subscriptions.navigationSelectedCategory]],
    ([selectedCategory]) => selectedCategory === "test",
  );
};
