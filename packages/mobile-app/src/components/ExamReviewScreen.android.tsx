import { useEffect, useState } from "react";
import {
  AccessibilityInfo,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  appIds,
  useRuntime,
  useSubscription,
  type TestSessionReviewItem,
} from "@ebtest/shared/uklad";
import { categoryDisplayName, useI18n } from "../i18n";
import { useColors } from "../theme";
import { BookmarkButton } from "./BookmarkButton";
import { ExamReviewSheet, reviewLabels } from "./ExamReviewSheet";
import { QuestionImage, useQuestionImage } from "./QuestionImage";
import {
  ArrowRight,
  ChevronRight,
  ChevronUp,
  DownArrow,
  GridIcon,
} from "./Icons";

function ReviewQuestion({
  item,
  imageWidth,
}: {
  item: TestSessionReviewItem;
  imageWidth: number;
}) {
  const c = useColors();
  const { t, language } = useI18n("ReviewQuestion");
  const [expanded, setExpanded] = useState(false);
  const { question, questionIndex, answerIndex, status } = item;
  const translation = language === "de" ? undefined : question[language];
  const explanation = translation?.explanation || question.explanation;
  const image = useQuestionImage(question.img?.url);
  const ink = { color: c.textColor };
  const muted = { color: c.textMutedColor };

  function answer(index: number) {
    const correct = index === question.correct;
    const chosen = index === answerIndex;
    const translated = translation?.answers?.[index]?.trim();
    const label = correct
      ? t(chosen ? "yourCorrectAnswer" : "correctAnswer")
      : chosen
        ? t("yourAnswer")
        : null;
    const letter = String.fromCharCode(65 + index);
    const color = correct ? c.successColor : c.errorColor;
    return (
      <View
        key={index}
        accessible
        style={[
          s.choice,
          label
            ? { backgroundColor: correct ? c.successLight : c.errorLight }
            : { borderColor: c.borderColor, borderWidth: 1 },
        ]}
      >
        {label && (
          <Text style={[s.answerLabel, { color }]}>
            {correct ? "✓" : "×"} {letter} · {label}
          </Text>
        )}
        <Text accessibilityLanguage="de" style={[s.german, s.answer, ink]}>
          {!label && `${letter} · `}
          {question.answers[index]}
        </Text>
        {!!translated && translated !== question.answers[index].trim() && (
          <Text style={[s.translation, muted]}>{translated}</Text>
        )}
      </View>
    );
  }

  return (
    <ScrollView style={s.scroll} contentContainerStyle={s.body}>
      <View
        style={[
          s.card,
          { borderColor: c.borderColor, backgroundColor: c.surfaceColor },
        ]}
      >
        <Text style={[s.meta, muted]}>
          <Text style={[s.questionNumber, ink]}>
            {t("examQuestion", { number: questionIndex + 1 })}
          </Text>
          {" · "}
          {categoryDisplayName(question.category, language)}
        </Text>
        <Text
          accessibilityRole="header"
          accessibilityLanguage="de"
          style={[s.question, s.german, ink]}
        >
          {question.question}
        </Text>
        {!!translation?.question && (
          <Text style={[s.translation, muted]}>{translation.question}</Text>
        )}
        {image && (
          <View style={s.imageContainer}>
            <QuestionImage
              image={image}
              width={imageWidth}
              accessibilityLabel={
                question.img?.text ||
                t("questionImage", { number: questionIndex + 1 })
              }
            />
            {!!question.img?.text && (
              <Text style={[s.translation, s.german, muted]}>
                {question.img.text}
              </Text>
            )}
          </View>
        )}
        <View style={s.choices}>
          {status === "unanswered" && (
            <Text style={[s.skipped, muted]}>{t("noAnswerSelected")}</Text>
          )}
          {answerIndex !== null &&
            status === "incorrect" &&
            answer(answerIndex)}
          {answer(question.correct)}
        </View>
        {!!explanation && (
          <View style={s.explanation}>
            <Text
              accessibilityRole="header"
              style={[s.explanationTitle, { color: c.successColor }]}
            >
              {t("explanation")}
            </Text>
            <Text
              style={[
                s.explanationText,
                ink,
                !translation?.explanation && s.german,
              ]}
            >
              {explanation}
            </Text>
          </View>
        )}
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityState={{ expanded }}
          style={[s.disclosure, { borderTopColor: c.borderColor }]}
          onPress={() => setExpanded(!expanded)}
        >
          <Text style={[s.moreText, ink]}>
            {t(expanded ? "hideOtherOptions" : "otherOptions")}
          </Text>
          {expanded ? (
            <ChevronUp color={c.textMutedColor} size={18} />
          ) : (
            <DownArrow color={c.textMutedColor} />
          )}
        </TouchableOpacity>
        {expanded && (
          <View style={s.remaining}>
            {question.answers.map((_, index) =>
              index !== answerIndex && index !== question.correct
                ? answer(index)
                : null,
            )}
          </View>
        )}
        <Text style={[s.catalogue, muted]}>
          {t("catalogueNumber", {
            number: String(question.globalIndex).padStart(3, "0"),
          })}
        </Text>
      </View>
    </ScrollView>
  );
}

export function ExamReviewScreen({ onClose }: { onClose: () => void }) {
  const c = useColors();
  const runtime = useRuntime();
  const { t, isRtl } = useI18n("ExamReviewScreen");
  const { width, fontScale } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const cardWidth = Math.min(
    s.card.maxWidth,
    width - insets.left - insets.right - 2 * s.body.paddingHorizontal,
  );
  const imageWidth =
    cardWidth - 2 * (s.card.paddingHorizontal + s.card.borderWidth);
  const { items, current, position } = useSubscription(
    [appIds.subscriptions.testSessionReview],
    "ExamReviewScreen",
  );
  const filter = useSubscription(
    [appIds.subscriptions.testSessionReviewFilter],
    "ExamReviewScreen",
  );
  const result = useSubscription(
    [appIds.subscriptions.testSessionResult],
    "ExamReviewScreen",
  );
  const [showSheet, setShowSheet] = useState(false);
  const openSheet = () => setShowSheet(true);
  const title = t(reviewLabels[filter]);
  const compact = width / fontScale < 345;
  const last = position === items.length - 1;
  const toSkipped = last && filter === "incorrect" && result.unanswered > 0;
  const next = () => {
    if (!last) runtime.dispatch([appIds.events.testSessionReviewStepped, 1]);
    else if (toSkipped)
      runtime.dispatch([
        appIds.events.testSessionReviewFilterSelected,
        "unanswered",
      ]);
    else onClose();
  };
  const navLabel = toSkipped
    ? "goToSkipped"
    : last
      ? "goToResults"
      : "reviewNext";
  const announced =
    current &&
    `${t("questionOfTotal", { current: current.questionIndex + 1, total: result.total })}. ${t(current.status)}`;
  useEffect(() => {
    if (announced) AccessibilityInfo.announceForAccessibility(announced);
  }, [announced]);

  if (!current) return null;
  return (
    <View style={s.screen}>
      <View style={s.header}>
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel={t("backToResult")}
          onPress={onClose}
          style={s.square}
        >
          <ArrowRight color={c.textColor} isRtl={!isRtl} size={24} />
        </TouchableOpacity>
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel={`${title}, ${t("reviewFilterLabel")}`}
          accessibilityState={{ expanded: showSheet }}
          onPress={openSheet}
          style={s.filter}
        >
          <Text style={[s.title, { color: c.textColor }]}>{title}</Text>
          <DownArrow color={c.textMutedColor} />
        </TouchableOpacity>
        <View style={s.square}>
          <BookmarkButton globalIndex={current.question.globalIndex} />
        </View>
      </View>
      <ReviewQuestion
        key={current.questionIndex}
        item={current}
        imageWidth={imageWidth}
      />
      <View
        style={[
          s.footer,
          { borderTopColor: c.borderColor, backgroundColor: c.surfaceColor },
        ]}
      >
        <View style={s.nav}>
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel={t("previousQuestion")}
            accessibilityState={{ disabled: position === 0 }}
            disabled={position === 0}
            onPress={() =>
              runtime.dispatch([appIds.events.testSessionReviewStepped, -1])
            }
            style={[s.navButton, position === 0 && s.disabled]}
          >
            <ChevronRight color={c.textColor} isRtl={!isRtl} size={20} />
            {!compact && (
              <Text style={[s.navText, { color: c.textColor }]}>
                {t("reviewPrevious")}
              </Text>
            )}
          </TouchableOpacity>
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel={`${t("questionOverview")}, ${t("reviewPosition", { current: position + 1, total: items.length })}`}
            onPress={openSheet}
            style={s.position}
          >
            <GridIcon color={c.textMutedColor} />
            <Text style={[s.positionText, { color: c.textMutedColor }]}>
              {t("itemOfTotal", { current: position + 1, total: items.length })}
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel={t(last ? navLabel : "nextQuestion")}
            onPress={next}
            style={[s.navButton, { backgroundColor: c.primaryColor }]}
          >
            {(!compact || last) && (
              <Text style={[s.navText, { color: c.primaryTextColor }]}>
                {t(navLabel)}
              </Text>
            )}
            {!last && (
              <ChevronRight
                color={c.primaryTextColor}
                isRtl={isRtl}
                size={20}
              />
            )}
          </TouchableOpacity>
        </View>
      </View>
      {showSheet && <ExamReviewSheet onClose={() => setShowSheet(false)} />}
    </View>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1 },
  header: {
    width: "100%",
    maxWidth: 720,
    alignSelf: "center",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 6,
    paddingVertical: 5,
  },
  square: {
    width: 48,
    height: 48,
    alignItems: "center",
    justifyContent: "center",
  },
  filter: {
    flexShrink: 1,
    minHeight: 48,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 8,
  },
  title: {
    fontSize: 18,
    fontWeight: "700",
    flexShrink: 1,
    textAlign: "center",
  },
  scroll: { flex: 1 },
  body: { paddingHorizontal: 13, paddingBottom: 16 },
  card: {
    width: "100%",
    maxWidth: 680,
    alignSelf: "center",
    borderRadius: 18,
    borderWidth: 1,
    paddingHorizontal: 18,
    paddingTop: 18,
    paddingBottom: 14,
  },
  meta: { fontSize: 13, lineHeight: 19, marginBottom: 10 },
  questionNumber: { fontWeight: "700" },
  german: { textAlign: "left", writingDirection: "ltr" },
  question: { fontSize: 18, lineHeight: 25, fontWeight: "700" },
  translation: { fontSize: 14, lineHeight: 20, marginTop: 4 },
  imageContainer: { marginTop: 14 },
  choices: { gap: 9, marginTop: 18 },
  choice: { borderRadius: 12, paddingVertical: 12, paddingHorizontal: 14 },
  skipped: { fontSize: 14, lineHeight: 20, fontWeight: "500" },
  answerLabel: {
    fontSize: 13,
    lineHeight: 18,
    fontWeight: "700",
    marginBottom: 4,
  },
  answer: { fontSize: 15, lineHeight: 21, fontWeight: "500" },
  explanation: { gap: 5, marginTop: 18 },
  explanationTitle: { fontSize: 14, lineHeight: 20, fontWeight: "700" },
  explanationText: { fontSize: 15, lineHeight: 23 },
  disclosure: {
    marginTop: 16,
    borderTopWidth: 1,
    minHeight: 48,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingVertical: 10,
  },
  moreText: { flex: 1, fontSize: 15, fontWeight: "600" },
  remaining: { gap: 8, paddingBottom: 10 },
  catalogue: { fontSize: 12, lineHeight: 17, marginTop: 5 },
  footer: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 10,
    paddingVertical: 10,
  },
  nav: {
    width: "100%",
    maxWidth: 680,
    alignSelf: "center",
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },
  navButton: {
    flex: 1,
    minWidth: 48,
    minHeight: 48,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
    borderRadius: 12,
    paddingHorizontal: 6,
    paddingVertical: 8,
  },
  navText: {
    flexShrink: 1,
    fontSize: 14,
    textAlign: "center",
    fontWeight: "700",
  },
  disabled: { opacity: 0.4 },
  position: {
    minHeight: 48,
    maxWidth: "38%",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingHorizontal: 6,
  },
  positionText: {
    fontSize: 13,
    fontVariant: ["tabular-nums"],
    fontWeight: "600",
    textAlign: "center",
    flexShrink: 1,
  },
});
