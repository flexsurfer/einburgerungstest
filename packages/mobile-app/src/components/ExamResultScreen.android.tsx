import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from "react-native";
import {
  appIds,
  useRuntime,
  useSubscription,
  type TestSessionResult,
} from "@ebtest/shared/uklad";
import { formatReviewMistakes, useI18n } from "../i18n";
import { useColors } from "../theme";
import {
  ArrowRight,
  CheckCircleIcon,
  ChevronRight,
  DocumentIcon,
  MinusCircleIcon,
  RestartIcon,
  TrophyIcon,
} from "./Icons";

function ExamScore({
  result,
  compact,
}: {
  result: TestSessionResult;
  compact: boolean;
}) {
  const c = useColors();
  const { t } = useI18n("ExamScore");
  const { correct, total, requiredCorrect, passed } = result;
  const perfect = total > 0 && correct === total;
  const difference = correct - requiredCorrect;
  const tint = passed ? c.successColor : c.errorColor;
  const Icon = perfect
    ? TrophyIcon
    : passed
      ? CheckCircleIcon
      : MinusCircleIcon;
  const delta = perfect
    ? t("allCorrect")
    : difference === 0
      ? t("atPassingScore")
      : difference > 0
        ? t("abovePassingScore", { count: difference })
        : difference === -1
          ? t("onePointShort")
          : t("pointsShort", { count: -difference });
  return (
    <>
      <View style={s.heading}>
        <Icon color={tint} size={28} />
        <Text
          accessibilityRole="header"
          style={[s.title, { color: c.textColor }]}
        >
          {t(perfect ? "perfectExam" : passed ? "passed" : "notPassed")}
        </Text>
      </View>
      <View
        accessible
        accessibilityLabel={`${t("correct")}, ${t("itemOfTotal", { current: correct, total })}`}
        style={[s.score, compact && s.compactScore]}
      >
        <Text
          style={[s.value, compact && s.smallValue, { color: c.textColor }]}
        >
          {correct}
        </Text>
        <Text style={[s.total, { color: c.textMutedColor }]}>
          {t("scoreOf", { total })}
        </Text>
      </View>
      <View style={[s.track, { backgroundColor: c.surfaceSoftColor }]}>
        <View
          style={[
            s.fill,
            {
              backgroundColor: passed ? c.primaryColor : c.errorColor,
              width: total ? `${(correct / total) * 100}%` : "0%",
            },
          ]}
        />
        {total >= requiredCorrect && (
          <View
            style={[
              s.threshold,
              {
                start: `${(requiredCorrect / total) * 100}%`,
                backgroundColor: c.textColor,
                borderColor: c.surfaceColor,
              },
            ]}
          />
        )}
      </View>
      <View style={s.comparison}>
        <Text style={[s.caption, { color: c.textMutedColor }]}>
          {t("passingScore", { count: requiredCorrect })}
        </Text>
        <Text style={[s.caption, s.delta, { color: tint }]}>{delta}</Text>
      </View>
    </>
  );
}

function ReviewLink({
  count,
  filter,
}: {
  count: number;
  filter: "unanswered" | "all";
}) {
  const runtime = useRuntime();
  const { t, isRtl } = useI18n("ExamResultLink");
  const c = useColors();
  const Icon = filter === "all" ? DocumentIcon : MinusCircleIcon;
  const label = t(filter === "all" ? "allQuestions" : "unanswered");
  return (
    <TouchableOpacity
      accessibilityRole="button"
      disabled={!count}
      accessibilityState={{ disabled: !count }}
      accessibilityLabel={`${label}, ${count}`}
      onPress={() =>
        runtime.dispatch([appIds.events.testSessionReviewOpened, filter])
      }
      style={[s.row, { borderColor: c.borderColor }]}
    >
      <Icon color={c.textMutedColor} size={20} />
      <Text
        style={[s.rowText, { color: count ? c.textColor : c.textMutedColor }]}
      >
        {label}
      </Text>
      <Text style={[s.count, { color: c.textMutedColor }]}>{count}</Text>
      <View style={s.indicator}>
        {count > 0 && <ChevronRight isRtl={isRtl} color={c.textMutedColor} />}
      </View>
    </TouchableOpacity>
  );
}

export function ExamResultScreen() {
  const runtime = useRuntime();
  const c = useColors();
  const { t, isRtl, language } = useI18n("ExamResultScreen");
  const result = useSubscription(
    [appIds.subscriptions.testSessionResult],
    "ExamResultScreen",
  );
  const finishReason = useSubscription(
    [appIds.subscriptions.testSessionFinishReason],
    "ExamResultScreen",
  );
  const { height, fontScale } = useWindowDimensions();
  const compact = height < 750 || fontScale > 1.15;
  const { incorrect, unanswered, total } = result;
  const action = incorrect ? "incorrect" : unanswered ? "unanswered" : null;
  const startAgain = () => runtime.dispatch([appIds.events.testSessionStarted]);
  const surface = {
    backgroundColor: c.surfaceColor,
    borderColor: c.borderColor,
  };
  return (
    <ScrollView
      contentContainerStyle={[s.content, compact && s.compactContent]}
    >
      <View style={s.column}>
        <View style={[s.card, surface, compact && s.compactCard]}>
          <ExamScore result={result} compact={compact} />
          {finishReason === "time-expired" && (
            <Text style={[s.note, { color: c.textColor }]}>
              {t("examTimeExpired")}
            </Text>
          )}
          <TouchableOpacity
            accessibilityRole="button"
            activeOpacity={0.8}
            onPress={
              action
                ? () =>
                    runtime.dispatch([
                      appIds.events.testSessionReviewOpened,
                      action,
                    ])
                : startAgain
            }
            style={[
              s.button,
              s.primary,
              { backgroundColor: c.primaryColor },
              compact && s.compactPrimary,
            ]}
          >
            <Text style={[s.buttonText, { color: c.primaryTextColor }]}>
              {incorrect
                ? formatReviewMistakes(language, incorrect)
                : unanswered
                  ? t("reviewSkipped", { count: unanswered })
                  : t("newExam")}
            </Text>
            <ArrowRight color={c.primaryTextColor} isRtl={isRtl} />
          </TouchableOpacity>
          {incorrect > 0 && (
            <Text style={[s.note, { color: c.textMutedColor }]}>
              {t("examMistakesAdded")}
            </Text>
          )}
          <View style={s.links}>
            {incorrect > 0 && (
              <ReviewLink filter="unanswered" count={unanswered} />
            )}
            <ReviewLink filter="all" count={total} />
          </View>
        </View>
        {action && (
          <TouchableOpacity
            accessibilityRole="button"
            activeOpacity={0.8}
            onPress={startAgain}
            style={[s.button, s.secondary, surface]}
          >
            <RestartIcon color={c.textColor} />
            <Text style={[s.buttonText, { color: c.textColor }]}>
              {t("newExam")}
            </Text>
          </TouchableOpacity>
        )}
      </View>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  content: {
    flexGrow: 1,
    justifyContent: "center",
    paddingHorizontal: 18,
    paddingTop: 24,
    paddingBottom: 40,
  },
  compactContent: { paddingHorizontal: 14, paddingVertical: 16 },
  column: { width: "100%", maxWidth: 540, alignSelf: "center", gap: 14 },
  card: {
    paddingHorizontal: 22,
    paddingTop: 28,
    paddingBottom: 8,
    borderRadius: 22,
    borderWidth: 1,
    elevation: 2,
  },
  compactCard: { paddingHorizontal: 17, paddingTop: 16 },
  heading: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 9,
  },
  title: {
    fontSize: 24,
    fontWeight: "800",
    textAlign: "center",
    flexShrink: 1,
  },
  score: {
    flexDirection: "row",
    alignItems: "baseline",
    justifyContent: "center",
    gap: 9,
    marginTop: 16,
    marginBottom: 20,
  },
  compactScore: { marginTop: 10, marginBottom: 14 },
  value: {
    fontSize: 68,
    fontWeight: "800",
    letterSpacing: -1.5,
    includeFontPadding: false,
  },
  smallValue: { fontSize: 52 },
  total: { fontSize: 22, fontWeight: "500", flexShrink: 1 },
  track: { height: 10, borderRadius: 6, marginBottom: 13 },
  fill: { height: "100%", borderRadius: 6 },
  threshold: {
    position: "absolute",
    width: 4,
    height: 20,
    top: -5,
    marginStart: -2,
    borderWidth: 1,
    borderRadius: 2,
  },
  comparison: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 6,
  },
  caption: { fontSize: 14, fontWeight: "500" },
  delta: { fontWeight: "700" },
  button: {
    minHeight: 52,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 14,
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  buttonText: {
    flexShrink: 1,
    textAlign: "center",
    fontSize: 16,
    fontWeight: "700",
  },
  primary: { marginTop: 26 },
  compactPrimary: { marginTop: 18 },
  secondary: { borderWidth: 1 },
  note: { marginTop: 11, textAlign: "center", fontSize: 13, lineHeight: 19 },
  links: { marginTop: 18 },
  row: {
    flexDirection: "row",
    gap: 10,
    minHeight: 56,
    paddingVertical: 12,
    borderTopWidth: 1,
    alignItems: "center",
  },
  rowText: { flex: 1, fontSize: 16, fontWeight: "600" },
  count: { fontSize: 16, fontWeight: "600", fontVariant: ["tabular-nums"] },
  indicator: { width: 18 },
});
