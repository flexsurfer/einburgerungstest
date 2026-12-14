import React, { memo } from "react";
import {
  View,
  Text,
  Image,
  useWindowDimensions,
  ScrollView,
  StyleSheet,
} from "react-native";
import { appIds, useSubscription } from "@ebtest/shared/uklad";
import { useColors, type Colors } from "../theme";
import { BookmarkButton } from "./BookmarkButton";
import { AnswerList } from "./AnswerList";
import { Question } from "../types";
import { useMobileImages } from "../assets";
import { categoryDisplayName, useI18n } from "../i18n";
import { TABLET_BREAKPOINT } from "../layout";

interface QuestionCardProps {
  question: Question;
  listIndex?: number;
  numColumns?: number;
  screenWidth?: number;
  gap?: number;
  scrollable?: boolean;
}

export const QuestionCard = memo<QuestionCardProps>(
  ({
    question,
    listIndex,
    numColumns = 1,
    screenWidth: propScreenWidth,
    gap = 0,
    scrollable = false,
  }) => {
    const images = useMobileImages();
    const uri = question.img?.url ?? undefined;

    const inGrid = !scrollable;
    const dimensions = useWindowDimensions();
    const screenWidth = propScreenWidth ?? dimensions.width;
    const horizontalPadding = inGrid ? 40 : 32;

    const cardWidth = inGrid
      ? (screenWidth - horizontalPadding - gap * (numColumns - 1)) / numColumns
      : screenWidth - horizontalPadding;

    const imageSize = uri ? Image.resolveAssetSource(images[uri]) : undefined;
    const wideCard = scrollable && screenWidth >= TABLET_BREAKPOINT;
    const sideBySide = wideCard && dimensions.fontScale <= 1.2 && !!imageSize;
    const contentWidth = cardWidth - (inGrid ? 32 : 40);
    const imageWidth = sideBySide ? (contentWidth - 20) / 2 : contentWidth;
    const height =
      imageSize?.width && imageSize?.height
        ? imageWidth / (imageSize.width / imageSize.height)
        : null;

    const colors = useColors();
    const { language, t } = useI18n("QuestionCard");
    const isLearnMode = useSubscription(
      [appIds.subscriptions.navigationIsLearnMode],
      "QuestionCard",
    );
    const translation =
      isLearnMode && language !== "de" ? question[language] : undefined;
    const explanation = translation?.explanation || question.explanation;
    const styleSheet = styles(colors, inGrid, wideCard);

    const metadata = (
      <View
        style={[styleSheet.questionMetaRow, scrollable && styleSheet.cardTop]}
      >
        <Text style={styleSheet.questionMetaText}>
          <Text style={styleSheet.globalNumberValue}>
            #{String(question.globalIndex).padStart(3, "0")}
          </Text>
          <Text style={styleSheet.questionCategory}>
            {" / "}
            {categoryDisplayName(question.category, language)}
          </Text>
        </Text>
        <BookmarkButton globalIndex={question.globalIndex} />
      </View>
    );
    const header = (
      <View
        style={[
          styleSheet.questionHeader,
          scrollable && styleSheet.stickyHeader,
        ]}
      >
        <Text
          accessibilityRole="header"
          accessibilityLanguage="de"
          style={styleSheet.questionText}
        >
          {question.question}
        </Text>
        {translation?.question ? (
          <Text style={styleSheet.translationText}>{translation.question}</Text>
        ) : null}
      </View>
    );
    const body = (
      <View
        style={[
          scrollable && styleSheet.cardBottom,
          sideBySide && styleSheet.illustrated,
        ]}
      >
        {height && uri && question.img && (
          <View
            style={[
              styleSheet.questionImageContainer,
              sideBySide && { width: imageWidth, marginBottom: 0 },
            ]}
          >
            <Image
              accessible={!question.img.text}
              accessibilityLabel={t("questionImage", {
                number: question.globalIndex,
              })}
              resizeMethod="resize"
              source={images[uri]}
              style={[styleSheet.image, { width: imageWidth, height }]}
              resizeMode="contain"
            />
            {question.img.text && (
              <Text style={styleSheet.questionImageText}>
                {question.img.text}
              </Text>
            )}
          </View>
        )}
        <View style={sideBySide && styleSheet.answerColumn}>
          <AnswerList
            question={question}
            listIndex={listIndex}
            translatedAnswers={translation?.answers}
          />
        </View>
      </View>
    );
    const explanationContent =
      isLearnMode && explanation ? (
        <View style={styleSheet.explanation}>
          <Text style={styleSheet.explanationTitle}>{t("explanation")}</Text>
          <Text style={styleSheet.explanationText}>{explanation}</Text>
        </View>
      ) : null;

    if (scrollable) {
      const centered = wideCard && dimensions.height >= 720;
      return (
        <ScrollView
          style={centered ? styleSheet.wideScroll : styleSheet.scrollContainer}
          contentContainerStyle={[
            styleSheet.scrollContent,
            centered && styleSheet.wideContent,
          ]}
          stickyHeaderIndices={
            dimensions.fontScale > 1.2 || dimensions.height < 630
              ? undefined
              : [1]
          }
        >
          {metadata}
          {header}
          {body}
          {explanationContent}
        </ScrollView>
      );
    }

    return (
      <View style={[styleSheet.container, inGrid && { width: cardWidth }]}>
        <View style={styleSheet.questionCard}>
          {metadata}
          {header}
          {body}
        </View>
        {explanationContent}
      </View>
    );
  },
);

const styles = (colors: Colors, inGrid: boolean, wideCard: boolean) => {
  // The sticky question splits the card into three adjacent surfaces.
  const edge = wideCard ? 1 : 0;
  const panel = {
    backgroundColor: wideCard ? colors.surfaceColor : colors.bgColor,
    paddingHorizontal: 20 - edge,
    borderColor: colors.borderColor,
    borderLeftWidth: edge,
    borderRightWidth: edge,
  };
  return StyleSheet.create({
    container: {
      marginVertical: inGrid ? 0 : 14,
    },
    questionCard: {
      backgroundColor: colors.bgColor,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: colors.borderColor,
      shadowColor: colors.shadowColor,
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.08,
      shadowRadius: 12,
      elevation: 5,
      padding: inGrid ? 16 : 20,
      paddingTop: 8,
      position: "relative",
      flexDirection: "column",
      minHeight: inGrid ? 240 : 200,
    },
    questionMetaRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      marginBottom: 4,
    },
    questionMetaText: {
      flex: 1,
      minWidth: 0,
      marginEnd: 12,
      color: colors.textMutedColor,
      fontSize: 12,
      lineHeight: 16,
    },
    globalNumberValue: {
      color: colors.textMutedColor,
      fontSize: 12,
      lineHeight: 16,
      fontWeight: "500",
      fontVariant: ["tabular-nums"],
    },
    questionHeader: {
      flexDirection: "column",
      marginBottom: inGrid ? 16 : 20,
    },
    scrollContainer: {
      flex: 1,
    },
    wideScroll: {
      flexGrow: 0,
      flexShrink: 1,
    },
    // Reserve room for the clear-answer action so navigation stays in place
    // through ordinary questions. Longer cards can use the whole viewport.
    wideContent: {
      minHeight: 472,
      justifyContent: "center",
    },
    illustrated: {
      flexDirection: "row",
      alignItems: "center",
      gap: 20,
    },
    answerColumn: {
      flex: 1,
    },
    scrollContent: {
      paddingHorizontal: 16,
      paddingVertical: 14,
    },
    cardTop: {
      ...panel,
      borderTopWidth: edge,
      borderTopLeftRadius: 12,
      borderTopRightRadius: 12,
      paddingTop: 8,
      marginBottom: 0,
    },
    stickyHeader: {
      ...panel,
      paddingTop: 4,
      paddingBottom: 16,
      marginBottom: 0,
    },
    cardBottom: {
      ...panel,
      borderBottomWidth: edge,
      borderBottomLeftRadius: 12,
      borderBottomRightRadius: 12,
      paddingBottom: 20,
    },
    questionText: {
      fontSize: 18,
      fontWeight: "600",
      color: colors.textColor,
      lineHeight: 26,
    },
    translationText: {
      fontSize: inGrid ? 15 : 13,
      lineHeight: inGrid ? 23 : 19,
      color: colors.textMutedColor,
      marginTop: 6,
    },
    explanation: {
      paddingHorizontal: inGrid ? 16 : 20,
      paddingTop: 16,
      paddingBottom: 8,
    },
    explanationTitle: {
      fontSize: 13,
      fontWeight: "700",
      color: colors.textMutedColor,
      marginBottom: 6,
    },
    explanationText: {
      fontSize: 15,
      lineHeight: 22,
      color: colors.textColor,
    },
    // The catalogue includes transparent images with black lettering.
    image: { backgroundColor: "#FFFFFF", borderRadius: 8 },
    questionImageContainer: {
      alignItems: "center",
      marginBottom: inGrid ? 16 : 20,
    },
    questionImageText: {
      fontSize: inGrid ? 13 : 14,
      color: colors.textColor,
      marginTop: 8,
      textAlign: "center",
      fontStyle: "italic",
      lineHeight: inGrid ? 18 : 20,
    },
    questionCategory: {
      fontWeight: "400",
    },
  });
};
