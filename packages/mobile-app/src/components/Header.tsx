import { memo, useCallback } from "react";
import {
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import {
  appIds,
  useRuntime,
  useSubscription,
  type QuestionLayout,
} from "@ebtest/shared/uklad";
import { useColors, type Colors } from "../theme";
import { CardIcon, GridIcon, HomeIcon } from "./Icons";
import { ExamTimer, FinishExamButton } from "./ExamSessionControls";
import { categoryDisplayName, useI18n } from "../i18n";

const layouts = [
  { value: "card", label: "singleQuestion", Icon: CardIcon },
  { value: "grid", label: "questionGrid", Icon: GridIcon },
] as const;

interface HeaderProps {
  layout?: QuestionLayout;
  showExamActions: boolean;
}

export const Header = memo(({ layout, showExamActions }: HeaderProps) => {
  const runtime = useRuntime();
  const colors = useColors();
  const { language, t } = useI18n("Header");
  const selectedCategory = useSubscription(
    [appIds.subscriptions.navigationSelectedCategory],
    "Header",
  );
  const questionCount = useSubscription(
    [appIds.subscriptions.practiceFilteredQuestionsCount],
    "Header",
  );
  const isLearnMode = useSubscription(
    [appIds.subscriptions.navigationIsLearnMode],
    "Header",
  );
  const examStatus = useSubscription(
    [appIds.subscriptions.testSessionStatus],
    "Header",
  );
  const showExamResult =
    Platform.OS === "android" &&
    selectedCategory === "test" &&
    examStatus === "completed";
  const s = styles(colors);

  const openHome = useCallback(() => {
    runtime.dispatch([appIds.events.navigationHomeRequested]);
  }, [runtime]);

  const title =
    selectedCategory === null
      ? t("allQuestions")
      : selectedCategory === "favorites"
        ? t("savedQuestionsLower")
        : selectedCategory === "wrong"
          ? t("reviewMistakes")
          : selectedCategory === "unanswered"
            ? t("unattemptedQuestions")
            : selectedCategory === "test"
              ? t("mockExamLower")
              : categoryDisplayName(selectedCategory, language);

  return (
    <View style={[s.header, showExamResult && s.resultHeader]}>
      <TouchableOpacity
        accessibilityLabel={t("backToHome")}
        accessibilityRole="button"
        onPress={openHome}
        style={s.homeButton}
      >
        <HomeIcon
          color={showExamResult ? colors.textColor : colors.textMutedColor}
          size={22}
        />
      </TouchableOpacity>

      <View style={s.titleContainer}>
        {showExamResult ? (
          <Text style={s.resultTitle}>{title}</Text>
        ) : (
          <>
            <Text style={s.eyebrow}>
              {isLearnMode
                ? t("learnMode")
                : selectedCategory === "test"
                  ? t("examMode")
                  : t("practiceMode")}
            </Text>
            <Text numberOfLines={1} style={s.title}>
              {title} · {questionCount}
            </Text>
          </>
        )}
      </View>
      {showExamActions && (
        <View style={s.examActions}>
          <ExamTimer />
          <FinishExamButton compact />
        </View>
      )}
      {layout && (
        <View style={s.layoutSwitch}>
          {layouts.map(({ value, label, Icon }) => {
            const selected = layout === value;
            return (
              <TouchableOpacity
                key={value}
                accessibilityRole="button"
                accessibilityLabel={t(label)}
                accessibilityState={{ selected }}
                hitSlop={{ top: 4, bottom: 4 }}
                activeOpacity={0.75}
                style={[s.layoutOption, selected && s.selectedOption]}
                onPress={() =>
                  runtime.dispatch([
                    appIds.events.navigationQuestionLayoutSelected,
                    value,
                  ])
                }
              >
                <Icon
                  size={21}
                  color={
                    selected ? colors.primaryTextColor : colors.textMutedColor
                  }
                />
              </TouchableOpacity>
            );
          })}
        </View>
      )}
    </View>
  );
});

const styles = (colors: Colors) =>
  StyleSheet.create({
    header: {
      zIndex: 1,
      minHeight: 68,
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      backgroundColor: "transparent",
      paddingHorizontal: 16,
      paddingVertical: 10,
    },
    homeButton: {
      width: 48,
      height: 48,
      alignItems: "flex-start",
      justifyContent: "center",
    },
    resultHeader: {
      minHeight: 56,
      paddingVertical: 4,
      paddingHorizontal: 20,
      gap: 0,
    },
    resultTitle: { color: colors.textColor, fontSize: 17, fontWeight: "700" },
    titleContainer: {
      flex: 1,
      minWidth: 0,
    },
    examActions: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      maxWidth: "66%",
    },
    layoutSwitch: {
      flexDirection: "row",
      padding: 3,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: colors.borderColor,
      backgroundColor: colors.surfaceColor,
    },
    layoutOption: {
      width: 48,
      height: 40,
      alignItems: "center",
      justifyContent: "center",
      borderRadius: 12,
    },
    selectedOption: {
      backgroundColor: colors.primaryColor,
    },
    eyebrow: {
      color: colors.textMutedColor,
      fontSize: 10,
      lineHeight: 14,
      fontWeight: "500",
      letterSpacing: 0.4,
      marginBottom: 1,
    },
    title: {
      color: colors.textMutedColor,
      fontSize: 14,
      lineHeight: 20,
      fontWeight: "500",
    },
  });
