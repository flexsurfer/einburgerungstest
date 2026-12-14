import React, { memo } from "react";
import { View } from "react-native";
import { Header } from "./Header";
import { QuestionListView } from "./QuestionListView";
import { QuestionCardView } from "./QuestionCardView";
import { useIsTablet } from "../hooks/useIsTablet";
import { appIds, useSubscription } from "@ebtest/shared/uklad";
import { ExamResultScreen } from "./ExamResultScreen";
import { ExamReviewModal } from "./ExamReviewModal";

export const QuestionView = memo(() => {
  const wide = useIsTablet();
  const layout = useSubscription(
    [appIds.subscriptions.navigationQuestionLayout],
    "QuestionView",
  );
  const pickerOpen = useSubscription(
    [appIds.subscriptions.navigationQuestionPickerVisible],
    "QuestionView",
  );
  const isTestMode = useSubscription(
    [appIds.subscriptions.navigationIsTestMode],
    "QuestionView",
  );
  const testSessionStatus = useSubscription(
    [appIds.subscriptions.testSessionStatus],
    "QuestionView",
  );

  // Keep the picker mounted if the device unfolds while it is open.
  const canChooseLayout = wide && !isTestMode;
  const showGrid = canChooseLayout && layout === "grid" && !pickerOpen;
  return (
    <>
      <Header
        layout={canChooseLayout ? layout : undefined}
        showExamActions={
          wide && isTestMode && testSessionStatus === "in-progress"
        }
      />
      <View style={{ flex: 1, zIndex: 0 }}>
        {isTestMode && testSessionStatus === "completed" ? (
          <>
            <ExamResultScreen />
            <ExamReviewModal />
          </>
        ) : showGrid ? (
          <QuestionListView />
        ) : (
          <QuestionCardView key={testSessionStatus} pickerOpen={pickerOpen} />
        )}
      </View>
    </>
  );
});
