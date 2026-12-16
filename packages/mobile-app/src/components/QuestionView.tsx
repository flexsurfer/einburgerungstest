import React, { memo, useCallback, useRef } from "react";
import { Platform, View } from "react-native";
import { Header } from "./Header";
import { QuestionListView } from "./QuestionListView";
import { QuestionCardView } from "./QuestionCardView";
import { QuestionPicker, type QuestionPickerHandle } from "./QuestionPicker";
import { useIsTablet } from "../hooks/useIsTablet";
import { appIds, useRuntime, useSubscription } from "@ebtest/shared/uklad";
import { ExamResultScreen } from "./ExamResultScreen";
import { ExamReviewModal } from "./ExamReviewModal";
import { ExamExitDialog } from "./ExamExitDialog";

export const QuestionView = memo(() => {
  const runtime = useRuntime();
  const picker = useRef<QuestionPickerHandle>(null);
  const openPicker = useCallback(() => {
    // Start the mounted Android sheet on the same press that requests it.
    picker.current?.startOpening();
    runtime.dispatch([appIds.events.navigationQuestionPickerShown, true]);
  }, [runtime]);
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
  const exitPromptVisible = useSubscription(
    [appIds.subscriptions.testSessionExitPromptVisible],
    "QuestionView",
  );

  // Keep the picker mounted if the device unfolds while it is open.
  const canChooseLayout = wide && !isTestMode;
  const showGrid = canChooseLayout && layout === "grid" && !pickerOpen;
  const overlay = Platform.OS === "android" && pickerOpen;
  const keepShell = Platform.OS === "android" && !isTestMode && !showGrid;
  return (
    <>
      <View
        style={{ flex: 1 }}
        pointerEvents={overlay ? "none" : "auto"}
        importantForAccessibility={overlay ? "no-hide-descendants" : "auto"}
      >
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
            <QuestionCardView
              key={testSessionStatus}
              onOpenPicker={openPicker}
            />
          )}
        </View>
      </View>
      {(pickerOpen || keepShell) && (
        <QuestionPicker ref={picker} visible={pickerOpen} />
      )}
      {exitPromptVisible && <ExamExitDialog />}
    </>
  );
});
