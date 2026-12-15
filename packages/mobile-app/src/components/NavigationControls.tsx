import React, { memo, useCallback } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  useWindowDimensions,
} from "react-native";
import { appIds, useRuntime, useSubscription } from "@ebtest/shared/uklad";
import { useColors, type Colors } from "../theme";
import { LeftArrow, RightArrow, DownArrow } from "./Icons";
import {
  ExamAnsweredProgress,
  ExamTimer,
  FinishExamButton,
} from "./ExamSessionControls";
import { useI18n } from "../i18n";
import { TABLET_BREAKPOINT } from "../layout";

type NavigationControlsProps = {
  width: number;
  onOpenPicker: () => void;
};

export const NavigationControls = memo(
  ({ width, onOpenPicker }: NavigationControlsProps) => {
    const runtime = useRuntime();
    const colors = useColors();
    const { fontScale } = useWindowDimensions();
    const wide = width >= TABLET_BREAKPOINT;
    const compact = width < 360 || width / fontScale < 340;
    const { isRtl, t } = useI18n("NavigationControls");

    const currentQuestionIndex = useSubscription(
      [appIds.subscriptions.navigationCurrentQuestionIndex],
      "NavigationControls",
    );
    const filteredQuestionsCount = useSubscription(
      [appIds.subscriptions.practiceFilteredQuestionsCount],
      "NavigationControls",
    );
    const isTestMode = useSubscription(
      [appIds.subscriptions.navigationIsTestMode],
      "NavigationControls",
    );

    const currentIndex = currentQuestionIndex || 0;
    const isFirstQuestion = currentIndex === 0;
    const isLastQuestion = currentIndex === filteredQuestionsCount - 1;
    const s = styles(colors, wide);
    const nextColor = isLastQuestion
      ? colors.disabledText
      : wide
        ? colors.primaryTextColor
        : colors.textMutedColor;

    const handlePrevious = useCallback(() => {
      if (!isFirstQuestion) {
        runtime.dispatch([appIds.events.navigationPrevious]);
      }
    }, [runtime, isFirstQuestion]);

    const handleNext = useCallback(() => {
      if (!isLastQuestion) {
        runtime.dispatch([appIds.events.navigationNext]);
      }
    }, [runtime, isLastQuestion]);

    const navigationRow = (
      <View style={s.container}>
        <TouchableOpacity
          style={[
            s.navButton,
            compact && { minWidth: 48 },
            isFirstQuestion && s.disabledButton,
          ]}
          accessibilityRole="button"
          onPress={handlePrevious}
          disabled={isFirstQuestion}
          accessibilityLabel={t("previousQuestion")}
        >
          <View style={{ flexDirection: "row", alignItems: "center" }}>
            <LeftArrow
              color={
                isFirstQuestion ? colors.disabledText : colors.textMutedColor
              }
              isRtl={isRtl}
            />
            {!compact && (
              <Text
                style={[
                  s.navButtonText,
                  isFirstQuestion && s.disabledButtonText,
                ]}
              >
                {t(wide ? "reviewPrevious" : "previous")}
              </Text>
            )}
          </View>
        </TouchableOpacity>

        {isTestMode && wide ? (
          <ExamAnsweredProgress compact />
        ) : isTestMode ? (
          <ExamTimer />
        ) : (
          <TouchableOpacity
            style={s.questionNumberButton}
            accessibilityRole="button"
            onPress={onOpenPicker}
          >
            <Text style={s.questionNumberText}>
              {t("itemOfTotal", {
                current: currentIndex + 1,
                total: filteredQuestionsCount,
              })}
            </Text>
            <DownArrow color={colors.textMutedColor} />
          </TouchableOpacity>
        )}

        <TouchableOpacity
          style={[
            s.navButton,
            wide && s.primaryButton,
            compact && { minWidth: 48 },
            isLastQuestion && s.disabledButton,
          ]}
          accessibilityRole="button"
          onPress={handleNext}
          disabled={isLastQuestion}
          accessibilityLabel={t("nextQuestion")}
        >
          <View style={{ flexDirection: "row", alignItems: "center" }}>
            {!compact && (
              <Text style={[s.navButtonText, { color: nextColor }]}>
                {t(wide ? "reviewNext" : "next")}
              </Text>
            )}
            <RightArrow color={nextColor} isRtl={isRtl} />
          </View>
        </TouchableOpacity>
      </View>
    );

    if (isTestMode && !wide) {
      return (
        <View style={s.examContainer}>
          {navigationRow}
          <ExamAnsweredProgress />
          <FinishExamButton />
        </View>
      );
    }

    return navigationRow;
  },
);

const styles = (colors: Colors, wide: boolean) =>
  StyleSheet.create({
    examContainer: {
      paddingBottom: 14,
      backgroundColor: "transparent",
    },
    container: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: 16,
      paddingTop: 10,
      paddingBottom: 14,
      backgroundColor: "transparent",
    },
    navButton: {
      minHeight: 48,
      paddingHorizontal: 10,
      paddingVertical: 9,
      borderRadius: 14,
      backgroundColor: colors.surfaceColor,
      minWidth: wide ? 112 : 80,
      alignItems: "center",
      justifyContent: "center",
    },
    primaryButton: {
      backgroundColor: colors.primaryColor,
    },
    disabledButton: {
      backgroundColor: "transparent",
    },
    navButtonText: {
      color: colors.textMutedColor,
      fontSize: wide ? 15 : 14,
      fontWeight: wide ? "600" : "500",
    },
    disabledButtonText: {
      color: colors.disabledText,
    },
    questionNumberButton: {
      justifyContent: "center",
      alignItems: "center",
      flexDirection: "row",
      paddingHorizontal: 10,
      paddingVertical: 9,
      borderRadius: 14,
      backgroundColor: "transparent",
      flexShrink: 1,
      minWidth: 80,
      minHeight: 48,
    },
    questionNumberText: {
      color: colors.textMutedColor,
      fontSize: wide ? 15 : 13,
      fontWeight: wide ? "600" : "400",
      fontVariant: ["tabular-nums"],
      flexShrink: 1,
      marginRight: 4,
    },
  });
