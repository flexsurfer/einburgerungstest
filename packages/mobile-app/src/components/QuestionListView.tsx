import React, { memo, useCallback, useMemo, useRef, useState } from "react";
import {
  View,
  Text,
  FlatList,
  StyleSheet,
  useWindowDimensions,
} from "react-native";
import { appIds, useRuntime, useSubscription } from "@ebtest/shared/uklad";
import { useColors, type Colors } from "../theme";
import { QuestionCard } from "./QuestionCard";
import { Question } from "../types";
import { questionRow, questionColumns } from "../layout";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useI18n } from "../i18n";

// Initial layout and programmatic restoration must not change the cursor.
const viewabilityConfig = {
  waitForInteraction: true,
  viewAreaCoveragePercentThreshold: 20,
  minimumViewTime: 100,
};
const verticalPadding = 16;

export const QuestionListView = memo(() => {
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const screenWidth = width - insets.left - insets.right;
  const numColumns = questionColumns(screenWidth);
  const category = useSubscription(
    [appIds.subscriptions.navigationSelectedCategory],
    "QuestionListView",
  );
  const index = useSubscription(
    [appIds.subscriptions.navigationCurrentQuestionIndex],
    "QuestionListView",
  );
  const visible =
    useSubscription(
      [appIds.subscriptions.navigationActiveScreen],
      "QuestionListView",
    ) === "questions";
  return (
    <QuestionGrid
      key={`${category}:${numColumns}`}
      index={index}
      visible={visible}
      screenWidth={screenWidth}
      numColumns={numColumns}
    />
  );
});

function QuestionGrid({
  screenWidth,
  numColumns,
  index,
  visible,
}: {
  index: number;
  visible: boolean;
  screenWidth: number;
  numColumns: number;
}) {
  const colors = useColors();
  const { t } = useI18n("QuestionListView");

  const filteredQuestions = useSubscription(
    [appIds.subscriptions.practiceFilteredQuestions],
    "QuestionView",
  ) as Question[];

  const padding = 40;
  const gap = 20;
  const runtime = useRuntime();
  // Start with the saved row at the top. After layout, prepend the earlier
  // rows using stable keys and let FlatList keep the visible row in place.
  // This also measures row zero for viewability without assuming fixed heights.
  const list = useRef<FlatList<Question>>(null);
  const [initialRow] = useState(() =>
    questionRow(index, filteredQuestions.length, numColumns),
  );
  const [start, setStart] = useState(initialRow * numColumns);
  const restoring = useRef(initialRow > 0);
  const data = useMemo(
    () => (start === 0 ? filteredQuestions : filteredQuestions.slice(start)),
    [filteredQuestions, start],
  );
  const stopRestoring = useCallback(() => {
    restoring.current = false;
  }, []);
  const onContentSizeChange = useCallback(() => {
    if (start > 0) {
      setStart(0);
      return;
    }
    // Variable row heights can shift the leading spacer during measurement.
    // Wait for the row layouts from this batch and follow the saved row.
    if (!restoring.current) return;
    requestAnimationFrame(() => {
      if (
        restoring.current &&
        initialRow * numColumns < filteredQuestions.length
      ) {
        list.current?.scrollToIndex({
          index: initialRow,
          viewOffset: verticalPadding,
          animated: false,
        });
      }
    });
  }, [start, initialRow, numColumns, filteredQuestions.length]);
  const onViewableItemsChanged = useCallback<
    NonNullable<
      React.ComponentProps<typeof FlatList<Question>>["onViewableItemsChanged"]
    >
  >(
    ({ viewableItems }) => {
      const first = viewableItems[0]?.index;
      if (
        !visible ||
        start !== 0 ||
        first == null ||
        viewableItems.some((item) => item.index === index)
      )
        return;
      runtime.dispatch([appIds.events.navigationQuestionSelected, first]);
    },
    [visible, start, index, runtime],
  );

  const renderQuestion = useCallback(
    ({ item, index }: { item: Question; index: number }) => (
      <QuestionCard
        question={item}
        listIndex={start + index}
        numColumns={numColumns}
        screenWidth={screenWidth}
        gap={gap}
      />
    ),
    [numColumns, screenWidth, gap, start],
  );

  const keyExtractor = useCallback(
    (item: Question) => item.globalIndex.toString(),
    [],
  );

  const ItemSeparatorComponent = useCallback(
    () => <View style={styles(colors, gap).separator} />,
    [colors, gap],
  );

  if (!filteredQuestions || filteredQuestions.length === 0) {
    return (
      <View style={styles(colors, gap).emptyContainer}>
        <Text style={styles(colors, gap).emptyText}>{t("noQuestions")}</Text>
      </View>
    );
  }

  return (
    <View style={styles(colors, gap).screen}>
      <FlatList
        ref={list}
        data={data}
        renderItem={renderQuestion}
        keyExtractor={keyExtractor}
        numColumns={numColumns}
        onContentSizeChange={onContentSizeChange}
        onScrollBeginDrag={stopRestoring}
        onTouchStart={stopRestoring}
        onScrollToIndexFailed={({ index, averageItemLength }) => {
          list.current?.scrollToOffset({
            offset: index * averageItemLength,
            animated: false,
          });
        }}
        viewabilityConfig={viewabilityConfig}
        onViewableItemsChanged={onViewableItemsChanged}
        columnWrapperStyle={styles(colors, padding).row}
        contentContainerStyle={styles(colors, padding).listContainer}
        ItemSeparatorComponent={ItemSeparatorComponent}
        showsVerticalScrollIndicator={false}
        removeClippedSubviews={false}
        maxToRenderPerBatch={4}
        windowSize={5}
        initialNumToRender={3}
        updateCellsBatchingPeriod={50}
        maintainVisibleContentPosition={{ minIndexForVisible: 0 }}
      />
    </View>
  );
}

const styles = (colors: Colors, padding = 40) =>
  StyleSheet.create({
    screen: {
      flex: 1,
    },
    listContainer: {
      paddingHorizontal: 0,
      paddingVertical: verticalPadding,
    },
    row: {
      justifyContent: "space-between",
      paddingHorizontal: padding / 2,
      marginBottom: 20,
    },
    separator: {
      height: 12,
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
