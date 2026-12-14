import React, { memo } from "react";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { View, Text, StyleSheet, useWindowDimensions } from "react-native";
import { appIds, useSubscription } from "@ebtest/shared/uklad";
import { useColors, type Colors } from "../theme";
import { QuestionCard } from "./QuestionCard";
import { NavigationControls } from "./NavigationControls";
import { QuestionPicker } from "./QuestionPicker";
import { Question } from "../types";
import { useI18n } from "../i18n";
import { QUESTION_COLUMN_WIDTH } from "../layout";

export const QuestionCardView = memo(
  ({ pickerOpen }: { pickerOpen: boolean }) => {
    const currentQuestion = useSubscription(
      [appIds.subscriptions.navigationCurrentQuestion],
      "QuestionCardView",
    ) as Question | null;
    const colors = useColors();
    const { t } = useI18n("QuestionCardView");
    const dimensions = useWindowDimensions();
    const insets = useSafeAreaInsets();
    const columnWidth = Math.min(
      QUESTION_COLUMN_WIDTH,
      dimensions.width - insets.left - insets.right,
    );

    const filteredQuestions = useSubscription(
      [appIds.subscriptions.practiceFilteredQuestions],
      "QuestionView",
    ) as Question[];

    if (!filteredQuestions || filteredQuestions.length === 0) {
      return (
        <View style={styles(colors).emptyContainer}>
          <Text style={styles(colors).emptyText}>{t("noQuestions")}</Text>
        </View>
      );
    }

    if (!currentQuestion) {
      return (
        <View style={styles(colors).emptyContainer}>
          <Text style={styles(colors).emptyText}>{t("loadingQuestion")}</Text>
        </View>
      );
    }

    return (
      <View style={styles(colors).column}>
        <QuestionCard
          key={currentQuestion.globalIndex}
          question={currentQuestion}
          screenWidth={columnWidth}
          scrollable
        />
        <NavigationControls width={columnWidth} />
        {pickerOpen && <QuestionPicker />}
      </View>
    );
  },
);

const styles = (colors: Colors) =>
  StyleSheet.create({
    column: {
      flex: 1,
      width: "100%",
      maxWidth: QUESTION_COLUMN_WIDTH,
      alignSelf: "center",
      justifyContent: "center",
    },
    emptyContainer: {
      flex: 1,
      justifyContent: "center",
      alignItems: "center",
      paddingHorizontal: 20,
    },
    emptyText: {
      fontSize: 16,
      color: colors.textColor,
      opacity: 0.6,
      textAlign: "center",
    },
  });
