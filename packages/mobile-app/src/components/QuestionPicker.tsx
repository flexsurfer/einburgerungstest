import React, {
  memo,
  useCallback,
  useDeferredValue,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  Animated,
  Easing,
  Modal,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  useAnimatedValue,
  useWindowDimensions,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  appIds,
  type QuestionPickerEntry,
  useSubscription,
} from "@ebtest/shared/uklad";
import { useColors, type Colors } from "../theme";
import { useI18n } from "../i18n";
import {
  QUESTION_COLUMN_WIDTH,
  TABLET_BREAKPOINT,
  questionRow,
} from "../layout";
import { schedulePreparation } from "../hooks/usePreparedScreens";
import { useQuestionPickerMotion } from "../hooks/useQuestionPickerMotion";

const MOBILE_COLUMNS = 4;
const WIDE_COLUMNS = 5;
const ITEM_HEIGHT = 78;
const ITEM_GAP = 10;
const ROW_HEIGHT = ITEM_HEIGHT + ITEM_GAP;
const INITIAL_ROWS = 8;
const ROWS_PER_BATCH = 6;
const KEEP_VISIBLE_ROW = { minIndexForVisible: 0 };

export type QuestionPickerHandle = { startOpening: () => void };
type PickerProps = {
  visible: boolean;
  ref: React.Ref<QuestionPickerHandle>;
};

export const QuestionPicker = memo(({ visible, ref }: PickerProps) => {
  const colors = useColors();
  const { t } = useI18n("QuestionPicker");
  const { width, height } = useWindowDimensions();
  const usesNativeIosSheet = Platform.OS === "ios";
  const numColumns = width >= TABLET_BREAKPOINT ? WIDE_COLUMNS : MOBILE_COLUMNS;
  const sheetHeight = usesNativeIosSheet
    ? height
    : Math.min(height * 0.88, 780);
  const styleSheet = useMemo(
    () => createStyles(colors, sheetHeight, usesNativeIosSheet),
    [colors, sheetHeight, usesNativeIosSheet],
  );
  const {
    animation,
    startOpening,
    showContent,
    open,
    closing,
    drag,
    scrollOffsetRef,
    onClose,
    onSelect,
  } = useQuestionPickerMotion(visible, sheetHeight);
  useImperativeHandle(ref, () => ({ startOpening }), [startOpening]);

  const content = (
    <View
      style={[
        styleSheet.modalRoot,
        Platform.OS === "android" && StyleSheet.absoluteFill,
      ]}
      pointerEvents={visible ? "auto" : "none"}
      importantForAccessibility={visible ? "auto" : "no-hide-descendants"}
    >
      {!usesNativeIosSheet && (
        <>
          <Animated.View
            pointerEvents="none"
            style={[
              StyleSheet.absoluteFill,
              styleSheet.backdrop,
              { opacity: animation.opacity },
            ]}
          />
          <Pressable
            accessibilityLabel={t("closeQuestionPicker")}
            accessibilityRole="button"
            onPress={onClose}
            style={StyleSheet.absoluteFill}
          />
        </>
      )}
      <Animated.View
        style={[
          styleSheet.sheet,
          !usesNativeIosSheet && {
            transform: [{ translateY: animation.translateY }],
          },
        ]}
      >
        <SafeAreaView
          accessibilityViewIsModal
          edges={["bottom"]}
          style={styleSheet.sheetContent}
        >
          <View
            style={styleSheet.dragRegion}
            {...(!usesNativeIosSheet ? drag.handle.panHandlers : {})}
          >
            <View style={styleSheet.grabberTouchArea}>
              <View style={styleSheet.grabber} />
            </View>
            <View style={styleSheet.header}>
              <View style={styleSheet.headerCopy}>
                <Text accessibilityRole="header" style={styleSheet.title}>
                  {t("selectQuestion")}
                </Text>
                <Text style={styleSheet.subtitle}>{t("jumpToQuestion")}</Text>
              </View>
              <TouchableOpacity
                accessibilityLabel={t("closeQuestionPicker")}
                accessibilityRole="button"
                activeOpacity={0.7}
                onPress={onClose}
                style={styleSheet.closeButton}
              >
                <Text style={styleSheet.closeButtonText}>×</Text>
              </TouchableOpacity>
            </View>
          </View>

          <View style={styleSheet.legend}>
            <LegendItem
              colors={colors}
              label={t("correct")}
              symbol="✓"
              tone="correct"
            />
            <LegendItem
              colors={colors}
              label={t("incorrect")}
              symbol="×"
              tone="incorrect"
            />
            <LegendItem
              colors={colors}
              label={t("unanswered")}
              symbol=""
              tone="unanswered"
            />
            <LegendItem
              colors={colors}
              label={t("current")}
              symbol="•"
              tone="current"
            />
          </View>

          <View
            style={styleSheet.listContainer}
            {...(!usesNativeIosSheet ? drag.list.panHandlers : {})}
          >
            {showContent && (
              <PickerList
                visible={visible}
                open={open}
                closing={closing}
                columns={numColumns}
                scrollOffsetRef={scrollOffsetRef}
                onSelect={onSelect}
                rippleColor={colors.accentMedium}
                styleSheet={styleSheet}
                t={t}
              />
            )}
          </View>
        </SafeAreaView>
      </Animated.View>
    </View>
  );

  if (Platform.OS === "android") return content;
  return (
    <Modal
      allowSwipeDismissal={usesNativeIosSheet}
      animationType={usesNativeIosSheet ? "slide" : "none"}
      onRequestClose={onClose}
      presentationStyle={usesNativeIosSheet ? "pageSheet" : "overFullScreen"}
      statusBarTranslucent={!usesNativeIosSheet}
      transparent={!usesNativeIosSheet}
      visible={visible}
    >
      {content}
    </Modal>
  );
});

type LegendTone = "correct" | "incorrect" | "unanswered" | "current";
type PickerStyles = ReturnType<typeof createStyles>;
type TileProps = {
  onSelect: (index: number) => void;
  rippleColor: string;
  styleSheet: PickerStyles;
  t: ReturnType<typeof useI18n>["t"];
};

// Mount a contiguous block around the cursor, then grow it in both directions.
// Each row stays mounted until the sheet closes.
function usePreparedRows(
  count: number,
  current: number,
  expand: boolean,
  closing: React.RefObject<boolean>,
) {
  const [limit, setLimit] = useState(INITIAL_ROWS);
  useEffect(() => {
    if (expand && limit < count) {
      return schedulePreparation(() => {
        if (!closing.current) setLimit(limit + ROWS_PER_BATCH);
      });
    }
  }, [closing, count, expand, limit]);
  const above = Math.floor((limit - INITIAL_ROWS) / 2);
  const first = Math.max(0, Math.min(current - above, count - limit));
  return { first, limit };
}

const PickerList = memo(
  ({
    visible,
    open,
    closing,
    columns,
    scrollOffsetRef,
    ...tile
  }: TileProps & {
    visible: boolean;
    open: boolean;
    closing: React.RefObject<boolean>;
    columns: number;
    scrollOffsetRef: React.RefObject<number>;
  }) => {
    const grid = useSubscription(
      [appIds.subscriptions.navigationQuestionPickerGrid],
      "QuestionPicker",
    );
    // Let the question card take priority over changes to the hidden preview.
    const deferredGrid = useDeferredValue(grid);
    const { entries, currentIndex: cursor } = visible ? grid : deferredGrid;
    // Keep this opening's scroll anchor and highlight while the card changes
    // underneath. Closing unmounts the list before the next preview.
    const [openingIndex, setOpeningIndex] = useState<number | null>(null);
    if (visible && openingIndex === null) setOpeningIndex(cursor);
    const currentIndex = openingIndex ?? cursor;

    const [revealed, setRevealed] = useState(Platform.OS !== "android");
    const reveal = useAnimatedValue(Platform.OS === "android" ? 0 : 1);
    useLayoutEffect(() => {
      if (!visible || Platform.OS !== "android") return;
      // Start as soon as both the press and the first rows are ready. Keep
      // the full fade even if a very early press beat idle preparation.
      const fade = Animated.timing(reveal, {
        toValue: 1,
        duration: 300,
        easing: Easing.inOut(Easing.quad),
        useNativeDriver: true,
      });
      fade.start(({ finished }) => {
        if (finished) setRevealed(true);
      });
      return () => fade.stop();
    }, [reveal, visible]);

    const list = useRef<React.ComponentRef<typeof ScrollView>>(null);
    const rows = useMemo(
      () =>
        Array.from(
          { length: Math.ceil(entries.length / columns) },
          (_, index) => entries.slice(index * columns, (index + 1) * columns),
        ),
      [columns, entries],
    );
    const row = questionRow(currentIndex, entries.length, columns);
    const { first, limit } = usePreparedRows(
      rows.length,
      row,
      open && revealed,
      closing,
    );
    const y = (row - first) * ROW_HEIGHT;
    // The cursor can move while the preview is hidden. Keep the offset
    // independent of batches prepended while the user is scrolling.
    const initialRow = Math.max(
      0,
      row - Math.max(0, rows.length - INITIAL_ROWS),
    );
    const initialOffset = useMemo(
      () => ({ x: 0, y: initialRow * ROW_HEIGHT }),
      [initialRow],
    );
    const scrollToCurrent = useCallback(() => {
      list.current?.scrollTo({ y, animated: false });
    }, [y]);

    const onScroll = useCallback(
      ({ nativeEvent }: NativeSyntheticEvent<NativeScrollEvent>) => {
        scrollOffsetRef.current = Math.max(0, nativeEvent.contentOffset.y);
      },
      [scrollOffsetRef],
    );

    return (
      <Animated.View
        style={[tile.styleSheet.listContainer, { opacity: reveal }]}
      >
        <ScrollView
          ref={list}
          contentContainerStyle={tile.styleSheet.grid}
          contentOffset={initialOffset}
          maintainVisibleContentPosition={
            visible ? KEEP_VISIBLE_ROW : undefined
          }
          onLayout={scrollToCurrent}
          onScroll={onScroll}
          removeClippedSubviews={false}
          scrollEventThrottle={16}
          showsVerticalScrollIndicator={false}
        >
          {rows.slice(first, first + limit).map((items, index) => (
            <QuestionPickerRow
              key={items[0].number}
              items={items}
              columns={columns}
              selected={first + index === row ? currentIndex : -1}
              {...tile}
            />
          ))}
        </ScrollView>
      </Animated.View>
    );
  },
);

const QuestionPickerRow = memo(
  ({
    items,
    columns,
    selected,
    ...tile
  }: TileProps & {
    items: QuestionPickerEntry[];
    columns: number;
    selected: number;
  }) => {
    return (
      <View style={tile.styleSheet.gridRow}>
        {items.map((item) => (
          <QuestionPickerTile
            key={item.number}
            {...item}
            {...tile}
            isSelected={item.filteredIndex === selected}
          />
        ))}
        {Array.from({ length: columns - items.length }, (_, index) => (
          <View key={`empty-${index}`} style={tile.styleSheet.emptySlot} />
        ))}
      </View>
    );
  },
);

const QuestionPickerTile = memo(
  ({
    number,
    filteredIndex,
    isSelected,
    isAnswered,
    isCorrect,
    onSelect,
    rippleColor,
    styleSheet,
    t,
  }: TileProps & QuestionPickerEntry & { isSelected: boolean }) => {
    const statusStyle = isAnswered
      ? isCorrect
        ? styleSheet.correctQuestionItem
        : styleSheet.incorrectQuestionItem
      : undefined;

    return (
      <Pressable
        accessibilityLabel={t("questionPickerItem", {
          index: filteredIndex + 1,
          number,
          status: isAnswered
            ? isCorrect
              ? t("answeredCorrectly")
              : t("answeredIncorrectly")
            : t("unansweredStatus"),
          current: isSelected ? t("currentQuestion") : "",
        })}
        accessibilityRole="button"
        accessibilityState={{ selected: isSelected }}
        android_ripple={{ color: rippleColor, borderless: false }}
        onPress={() => onSelect(filteredIndex)}
        style={({ pressed }) => [
          styleSheet.questionItem,
          statusStyle,
          isSelected && styleSheet.selectedQuestionItem,
          pressed && styleSheet.pressedQuestionItem,
        ]}
      >
        <Text style={styleSheet.listNumber}>{filteredIndex + 1}</Text>
        <Text style={styleSheet.globalNumber}>#{number}</Text>
        {isAnswered ? (
          <View
            style={[
              styleSheet.statusBadge,
              isCorrect
                ? styleSheet.correctStatusBadge
                : styleSheet.incorrectStatusBadge,
            ]}
          >
            <Text style={styleSheet.statusBadgeText}>
              {isCorrect ? "✓" : "×"}
            </Text>
          </View>
        ) : isSelected ? (
          <View style={styleSheet.currentStatusBadge}>
            <View style={styleSheet.currentStatusDot} />
          </View>
        ) : null}
      </Pressable>
    );
  },
);

const LegendItem = ({
  colors,
  label,
  symbol,
  tone,
}: {
  colors: Colors;
  label: string;
  symbol: string;
  tone: LegendTone;
}) => {
  const toneStyles: Record<LegendTone, { bg: string; border: string }> = {
    correct: { bg: colors.successLight, border: colors.successColor },
    incorrect: { bg: colors.errorLight, border: colors.errorColor },
    unanswered: { bg: colors.surfaceColor, border: colors.textMutedColor },
    current: { bg: colors.orangeLight, border: colors.orangeColor },
  };
  const toneStyle = toneStyles[tone];

  return (
    <View style={[styles.legendItem, { borderColor: toneStyle.border }]}>
      <View
        style={[
          styles.legendIcon,
          { backgroundColor: toneStyle.bg, borderColor: toneStyle.border },
        ]}
      >
        <Text style={[styles.legendSymbol, { color: toneStyle.border }]}>
          {symbol}
        </Text>
      </View>
      <Text style={[styles.legendText, { color: colors.textColor }]}>
        {label}
      </Text>
    </View>
  );
};

const createStyles = (
  colors: Colors,
  sheetHeight: number,
  usesNativeIosSheet: boolean,
) => {
  return StyleSheet.create({
    modalRoot: {
      flex: 1,
      justifyContent: "flex-end",
      backgroundColor: usesNativeIosSheet ? colors.surfaceColor : "transparent",
    },
    backdrop: {
      backgroundColor: "rgba(5, 18, 12, 0.48)",
    },
    sheet: {
      width: "100%",
      maxWidth: QUESTION_COLUMN_WIDTH,
      alignSelf: "center",
      height: usesNativeIosSheet ? "100%" : sheetHeight,
      backgroundColor: colors.surfaceColor,
      borderTopLeftRadius: usesNativeIosSheet ? 0 : 28,
      borderTopRightRadius: usesNativeIosSheet ? 0 : 28,
      overflow: "hidden",
      shadowColor: "#000000",
      shadowOffset: { width: 0, height: -8 },
      shadowOpacity: usesNativeIosSheet ? 0 : 0.18,
      shadowRadius: 24,
      elevation: 18,
    },
    sheetContent: {
      flex: 1,
    },
    dragRegion: {
      backgroundColor: colors.surfaceColor,
    },
    grabberTouchArea: {
      height: 28,
      alignItems: "center",
      justifyContent: "center",
    },
    grabber: {
      width: 42,
      height: 5,
      borderRadius: 3,
      backgroundColor: colors.borderColor,
    },
    header: {
      flexDirection: "row",
      alignItems: "center",
      paddingHorizontal: 20,
      paddingTop: 13,
      paddingBottom: 14,
    },
    headerCopy: {
      flex: 1,
      paddingRight: 12,
    },
    title: {
      color: colors.textColor,
      fontSize: 24,
      fontWeight: "800",
      letterSpacing: -0.4,
    },
    subtitle: {
      color: colors.textMutedColor,
      fontSize: 14,
      lineHeight: 20,
      marginTop: 3,
    },
    closeButton: {
      width: 44,
      height: 44,
      borderRadius: 14,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: colors.surfaceSoftColor,
      borderColor: colors.borderColor,
      borderWidth: 1,
    },
    closeButtonText: {
      color: colors.textColor,
      fontSize: 28,
      fontWeight: "300",
      lineHeight: 30,
      marginTop: -2,
    },
    legend: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: 8,
      paddingHorizontal: 20,
      paddingBottom: 14,
    },
    listContainer: {
      flex: 1,
    },
    grid: {
      paddingHorizontal: 16,
      paddingTop: 4,
      paddingBottom: 24,
    },
    gridRow: {
      flexDirection: "row",
      gap: ITEM_GAP,
      marginBottom: ITEM_GAP,
    },
    emptySlot: {
      flex: 1,
    },
    questionItem: {
      flex: 1,
      height: ITEM_HEIGHT,
      borderRadius: 14,
      backgroundColor: colors.surfaceColor,
      borderWidth: 1,
      borderColor: colors.borderColor,
      alignItems: "center",
      justifyContent: "center",
      position: "relative",
    },
    pressedQuestionItem: {
      opacity: 0.72,
      transform: [{ scale: 0.97 }],
    },
    selectedQuestionItem: {
      borderColor: colors.orangeColor,
      borderWidth: 2,
      backgroundColor: colors.orangeLight,
    },
    correctQuestionItem: {
      borderColor: colors.successColor,
      backgroundColor: colors.successLight,
    },
    incorrectQuestionItem: {
      borderColor: colors.errorColor,
      backgroundColor: colors.errorLight,
    },
    listNumber: {
      color: colors.textColor,
      fontSize: 21,
      fontWeight: "800",
      fontVariant: ["tabular-nums"],
      lineHeight: 25,
    },
    globalNumber: {
      color: colors.textMutedColor,
      fontSize: 11,
      fontWeight: "600",
      fontVariant: ["tabular-nums"],
      lineHeight: 16,
    },
    statusBadge: {
      position: "absolute",
      top: 5,
      right: 5,
      width: 18,
      height: 18,
      borderRadius: 9,
      alignItems: "center",
      justifyContent: "center",
    },
    correctStatusBadge: {
      backgroundColor: colors.successColor,
    },
    incorrectStatusBadge: {
      backgroundColor: colors.errorColor,
    },
    statusBadgeText: {
      color: colors.primaryTextColor,
      fontSize: 13,
      fontWeight: "800",
      lineHeight: 15,
    },
    currentStatusBadge: {
      position: "absolute",
      top: 5,
      right: 5,
      width: 18,
      height: 18,
      borderRadius: 9,
      borderWidth: 2,
      borderColor: colors.orangeColor,
      alignItems: "center",
      justifyContent: "center",
    },
    currentStatusDot: {
      width: 6,
      height: 6,
      borderRadius: 3,
      backgroundColor: colors.orangeColor,
    },
  });
};

const styles = StyleSheet.create({
  legendItem: {
    minHeight: 34,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 10,
    borderWidth: 1,
    borderRadius: 17,
  },
  legendIcon: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 1.5,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 6,
  },
  legendSymbol: {
    fontSize: 12,
    fontWeight: "800",
    lineHeight: 14,
  },
  legendText: {
    fontSize: 12,
    fontWeight: "600",
  },
});
