import React, { memo } from "react";
import { TouchableOpacity, Text, StyleSheet, View } from "react-native";
import { Answer } from "../types";
import { type Colors, useColors } from "../theme";
import { useI18n } from "../i18n";

interface AnswerButtonProps {
  answer: Answer;
  translation?: string;
  index: number;
  isCorrect: boolean;
  isSelected: boolean;
  showAnswers: boolean;
  disabled: boolean;
  isExamMode: boolean;
  onClick: (index: number) => void;
  userAnswer: number | undefined;
  mistakeCount?: number;
  revealCorrectAnswer?: boolean;
}

export const AnswerButton = memo<AnswerButtonProps>(
  ({
    answer,
    translation,
    index,
    isCorrect,
    isSelected,
    showAnswers,
    disabled,
    isExamMode,
    onClick,
    userAnswer,
    mistakeCount = 0,
    revealCorrectAnswer = false,
  }) => {
    const { t } = useI18n("AnswerButton");
    const sheet = styles(useColors());
    const revealed =
      !isExamMode &&
      (showAnswers || revealCorrectAnswer || userAnswer !== undefined);
    const correct = revealed && isCorrect;
    const incorrect = revealed && isSelected && !isCorrect;
    const showMistake = !isExamMode && mistakeCount > 0;
    const negative = !correct && (incorrect || showMistake);
    const selected = isExamMode && isSelected;
    const result = correct
      ? t(isSelected ? "yourCorrectAnswer" : "correctAnswer")
      : incorrect
        ? t("yourIncorrectAnswer")
        : undefined;
    const mistakes = showMistake
      ? `${mistakeCount} ${t(mistakeCount === 1 ? "mistake" : "mistakesPlural", { count: mistakeCount })}`
      : undefined;

    return (
      <TouchableOpacity
        style={[
          sheet.answerButton,
          sheet.defaultButton,
          selected && sheet.selectedButton,
          correct && sheet.correctButton,
          negative && sheet.incorrectButton,
        ]}
        onPress={() => onClick(index)}
        activeOpacity={0.7}
        disabled={disabled}
        accessibilityRole="button"
        accessibilityLabel={[answer, translation, result, mistakes]
          .filter(Boolean)
          .join("\n")}
        accessibilityLiveRegion={isSelected && revealed ? "polite" : "none"}
        accessibilityState={{ disabled, selected: isSelected }}
      >
        <View style={sheet.answerContent}>
          <Text
            accessibilityLanguage="de"
            style={[
              sheet.answerText,
              selected && sheet.selectedText,
              correct && sheet.correctText,
              negative && sheet.incorrectText,
            ]}
          >
            {answer}
          </Text>
          {translation ? (
            <Text style={sheet.translationText}>{translation}</Text>
          ) : null}
          {mistakes && <Text style={sheet.mistakeCountText}>{mistakes}</Text>}
        </View>
        {result && (
          <Text
            accessible={false}
            style={[
              sheet.symbol,
              correct ? sheet.correctText : sheet.incorrectText,
            ]}
          >
            {correct ? "✓" : "×"}
          </Text>
        )}
      </TouchableOpacity>
    );
  },
);

const styles = (colors: Colors) =>
  StyleSheet.create({
    answerButton: {
      minHeight: 48,
      paddingHorizontal: 16,
      paddingVertical: 12,
      borderRadius: 8,
      marginBottom: 10,
      borderWidth: 1,
      borderColor: colors.borderColor,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: 10,
    },
    answerContent: {
      flex: 1,
    },
    answerText: {
      fontSize: 16,
      lineHeight: 22,
      fontWeight: "500",
      color: colors.textColor,
    },
    translationText: {
      fontSize: 13,
      lineHeight: 19,
      color: colors.textMutedColor,
      marginTop: 4,
    },
    defaultButton: {
      backgroundColor: colors.bgColor,
    },

    selectedButton: {
      backgroundColor: colors.surfaceSoftColor,
      borderColor: colors.textMutedColor,
      borderWidth: 2,
    },
    selectedText: {
      color: colors.textColor,
      fontWeight: "700",
    },
    correctButton: {
      backgroundColor: colors.successLight,
      borderColor: colors.successColor,
    },
    correctText: {
      color: colors.successColor,
    },
    incorrectButton: {
      backgroundColor: colors.errorLight,
      borderColor: colors.errorColor,
    },
    incorrectText: {
      color: colors.errorColor,
    },
    symbol: { fontSize: 20, fontWeight: "700" },
    mistakeCountText: {
      marginTop: 4,
      color: colors.textMutedColor,
      fontSize: 12,
      fontWeight: "500",
    },
  });
