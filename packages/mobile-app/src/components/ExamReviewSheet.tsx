import { useMemo, useState } from "react";
import {
  Animated,
  Modal,
  PanResponder,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  useAnimatedValue,
  useWindowDimensions,
} from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import {
  appIds,
  useRuntime,
  useSubscription,
  type TestSessionAnswerStatus,
  type TestSessionReviewFilter,
} from "@ebtest/shared/uklad";
import { useI18n, type TranslationKey } from "../i18n";
import { useColors } from "../theme";
import { ArrowRight } from "./Icons";

const filters: TestSessionReviewFilter[] = [
  "all",
  "incorrect",
  "unanswered",
  "correct",
];
export const reviewLabels: Record<TestSessionReviewFilter, TranslationKey> = {
  all: "allQuestions",
  incorrect: "mistakes",
  unanswered: "unanswered",
  correct: "correct",
};
const symbols: Record<TestSessionAnswerStatus, string> = {
  correct: "✓",
  incorrect: "×",
  unanswered: "–",
};

export function ExamReviewSheet({ onClose }: { onClose: () => void }) {
  const c = useColors();
  const { t, isRtl } = useI18n("ExamReviewSheet");
  const runtime = useRuntime();
  const result = useSubscription(
    [appIds.subscriptions.testSessionResult],
    "ExamReviewSheet",
  );
  const active = useSubscription(
    [appIds.subscriptions.testSessionReviewFilter],
    "ExamReviewSheet",
  );
  const current = useSubscription(
    [appIds.subscriptions.testSessionReviewQuestionIndex],
    "ExamReviewSheet",
  );
  // Only the open sheet owns this unconfirmed choice. Back discards it.
  const [draft, setDraft] = useState<TestSessionReviewFilter | null>(null);
  const filter = draft ?? active;
  const items = useSubscription(
    [appIds.subscriptions.testSessionReviewPreview, filter],
    "ExamReviewSheet",
  );
  const { width: screenWidth, fontScale } = useWindowDimensions();
  const [width, setWidth] = useState(
    Math.min(screenWidth, sheetMaxWidth) - sheetPadding * 2,
  );
  const columns = Math.max(
    1,
    Math.min(
      width >= 480 ? 8 : 6,
      Math.floor(width / Math.max(54, 44 * fontScale)),
    ),
  );
  const translateY = useAnimatedValue(0);
  const drag = useMemo(() => {
    const reset = () =>
      Animated.spring(translateY, {
        toValue: 0,
        bounciness: 0,
        useNativeDriver: true,
      }).start();
    return PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onPanResponderMove: (_, g) => translateY.setValue(Math.max(0, g.dy)),
      onPanResponderRelease: (_, g) => {
        if (g.dy > 80 || g.vy > 0.8) onClose();
        else reset();
      },
      onPanResponderTerminate: reset,
    });
  }, [translateY, onClose]);
  const tones = {
    correct: { color: c.successColor, backgroundColor: c.successLight },
    incorrect: { color: c.errorColor, backgroundColor: c.errorLight },
    unanswered: {
      color: c.textMutedColor,
      backgroundColor: c.surfaceSoftColor,
    },
  };
  return (
    <Modal
      transparent
      statusBarTranslucent
      navigationBarTranslucent
      animationType="fade"
      onRequestClose={onClose}
    >
      <SafeAreaProvider>
        <SafeAreaView
          edges={["top", "left", "right"]}
          style={[s.root, { direction: isRtl ? "rtl" : "ltr" }]}
        >
          <Pressable
            onPress={onClose}
            accessibilityRole="button"
            accessibilityLabel={t("cancel")}
            style={StyleSheet.absoluteFill}
          />
          <Animated.View
            style={[
              s.sheet,
              { backgroundColor: c.surfaceColor, transform: [{ translateY }] },
            ]}
          >
            <SafeAreaView
              edges={["bottom"]}
              style={s.inside}
              accessibilityViewIsModal
            >
              <View collapsable={false} {...drag.panHandlers}>
                <View
                  style={[s.handle, { backgroundColor: c.textMutedColor }]}
                />
                <View style={s.header}>
                  <Text
                    accessibilityRole="header"
                    style={[s.title, { color: c.textColor }]}
                  >
                    {t("questionOverview")}
                  </Text>
                  <TouchableOpacity
                    onPress={onClose}
                    accessibilityRole="button"
                    accessibilityLabel={t("closeQuestionPicker")}
                    style={s.close}
                  >
                    <Text style={[s.cross, { color: c.textColor }]}>×</Text>
                  </TouchableOpacity>
                </View>
              </View>
              <ScrollView style={s.scroll} contentContainerStyle={s.list}>
                <View
                  onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
                  style={s.wrap}
                  accessibilityLabel={t("reviewFilterLabel")}
                  accessibilityRole="radiogroup"
                >
                  {filters.map((value) => {
                    const count =
                      value === "all" ? result.total : result[value];
                    const checked = filter === value;
                    const color = checked
                      ? c.primaryTextColor
                      : c.textMutedColor;
                    const label = t(reviewLabels[value]);
                    return (
                      <View
                        style={[
                          s.cell,
                          { width: width / fontScale < 240 ? "100%" : "50%" },
                        ]}
                        key={value}
                      >
                        <TouchableOpacity
                          accessibilityRole="radio"
                          accessibilityLabel={`${label}, ${count}`}
                          accessibilityState={{ checked, disabled: !count }}
                          disabled={!count}
                          onPress={() => setDraft(value)}
                          style={[
                            s.filter,
                            {
                              backgroundColor: checked
                                ? c.primaryColor
                                : count
                                  ? c.surfaceColor
                                  : c.surfaceSoftColor,
                              borderColor: checked
                                ? c.primaryColor
                                : c.borderColor,
                            },
                          ]}
                        >
                          <Text style={[s.label, { color }]}>{label}</Text>
                          <Text style={[s.count, { color }]}>{count}</Text>
                        </TouchableOpacity>
                      </View>
                    );
                  })}
                </View>
                <View style={s.wrap}>
                  {items.map(({ questionIndex, status }) => {
                    const { color, backgroundColor } = tones[status];
                    const selected = questionIndex === current;
                    return (
                      <View
                        key={questionIndex}
                        style={[s.cell, { width: `${100 / columns}%` }]}
                      >
                        <TouchableOpacity
                          accessibilityRole="button"
                          accessibilityState={{ selected }}
                          accessibilityLabel={t("reviewQuestionLabel", {
                            number: questionIndex + 1,
                            status: t(status),
                          })}
                          style={[
                            s.tile,
                            {
                              backgroundColor,
                              borderColor: selected
                                ? c.textColor
                                : "transparent",
                            },
                          ]}
                          onPress={() => {
                            runtime.dispatch([
                              appIds.events.testSessionReviewQuestionSelected,
                              questionIndex,
                              filter,
                            ]);
                            onClose();
                          }}
                        >
                          <Text style={[s.number, { color }]}>
                            {questionIndex + 1}
                          </Text>
                          <Text style={[s.symbol, { color }]}>
                            {symbols[status]}
                          </Text>
                        </TouchableOpacity>
                      </View>
                    );
                  })}
                </View>
              </ScrollView>
              <TouchableOpacity
                accessibilityRole="button"
                style={[s.apply, { backgroundColor: c.primaryColor }]}
                onPress={() => {
                  if (filter !== active)
                    runtime.dispatch([
                      appIds.events.testSessionReviewFilterSelected,
                      filter,
                    ]);
                  onClose();
                }}
              >
                <Text style={[s.applyText, { color: c.primaryTextColor }]}>
                  {t("goToQuestions")}
                </Text>
                <ArrowRight color={c.primaryTextColor} isRtl={isRtl} />
              </TouchableOpacity>
            </SafeAreaView>
          </Animated.View>
        </SafeAreaView>
      </SafeAreaProvider>
    </Modal>
  );
}

const sheetMaxWidth = 600;
const sheetPadding = 13;
const s = StyleSheet.create({
  root: {
    flex: 1,
    justifyContent: "flex-end",
    backgroundColor: "rgba(5, 18, 12, 0.48)",
  },
  sheet: {
    width: "100%",
    maxWidth: sheetMaxWidth,
    alignSelf: "center",
    maxHeight: "95%",
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
  },
  inside: { flexShrink: 1, paddingHorizontal: sheetPadding },
  handle: {
    height: 4,
    width: 38,
    marginTop: 10,
    marginBottom: 4,
    borderRadius: 2,
    alignSelf: "center",
    opacity: 0.5,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingStart: 4,
    marginBottom: 6,
  },
  title: { flex: 1, fontSize: 19, fontWeight: "700" },
  close: {
    width: 48,
    height: 48,
    alignItems: "center",
    justifyContent: "center",
  },
  cross: { fontSize: 26 },
  scroll: { flexGrow: 0 },
  list: { gap: 10 },
  wrap: { flexDirection: "row", flexWrap: "wrap" },
  cell: { padding: 3 },
  filter: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    minHeight: 48,
    gap: 6,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  label: { flex: 1, fontSize: 14, fontWeight: "600" },
  count: { fontSize: 14, fontWeight: "700" },
  tile: {
    flexDirection: "row",
    minHeight: 48,
    gap: 2,
    justifyContent: "center",
    alignItems: "center",
    borderRadius: 11,
    borderWidth: 2,
    paddingVertical: 5,
  },
  number: { fontSize: 15, fontWeight: "700", fontVariant: ["tabular-nums"] },
  symbol: { fontSize: 12, fontWeight: "600" },
  apply: {
    minHeight: 50,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginHorizontal: 3,
    marginTop: 14,
    marginBottom: 12,
    borderRadius: 14,
  },
  applyText: {
    fontSize: 16,
    fontWeight: "700",
    flexShrink: 1,
    textAlign: "center",
  },
});
