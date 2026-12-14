import { useEffect } from "react";
import {
  AppState,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Path } from "react-native-svg";
import { appIds, useRuntime, useSubscription } from "@ebtest/shared/uklad";
import { useI18n } from "../i18n";
import { useColors } from "../theme";

// Android's cursive font falls back to regular sans for Cyrillic. Keep
// the localized name available to screen readers alongside the lettering.
function AuthorName() {
  const { t, language } = useI18n("AuthorName");
  const colors = useColors();
  const name = t("ratingAuthor");
  if (language === "ru" || language === "uk") {
    const vowel =
      language === "ru"
        ? "M75 26 C88 23 88 14 82 17 C75 20 69 41 94 17"
        : "M74 26 L82 17 Q73 39 94 17 M84 11 l1 -1";
    return (
      <View accessible accessibilityLabel={name}>
        <Svg width={108} height={40} viewBox="0 0 122 46">
          <Path
            d={`M2 32 C7 33 14 18 25 7 Q32 0 28 10 C25 19 19 35 28 28 Q32 25 35 18 M4 24 Q17 22 32 19
              M35 18 L31 30 M33 24 L43 23 M45 17 Q38 35 46 28 L51 22
              M60 20 C59 14 51 18 48 26 C45 35 56 27 61 17 Q54 45 45 43 C38 41 58 31 65 22
              M66 18 L58 42 M64 25 C78 3 80 28 68 29 C64 29 66 25 68 26 Q71 28 75 26
              ${vowel} M94 17 C84 40 101 25 104 17 C97 36 109 24 119 19 M97 10 Q99 15 106 9`}
            stroke={colors.primaryColor}
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2.1}
            fill="none"
          />
        </Svg>
      </View>
    );
  }
  return (
    <Text style={[styles.signature, { color: colors.primaryColor }]}>
      {name}
    </Text>
  );
}

/** Mounted only on the settled, hydrated Android home screen. */
export function RatingPrompt() {
  const runtime = useRuntime();
  const visible = useSubscription(
    [appIds.subscriptions.ratingPromptVisible],
    "RatingPrompt",
  );
  useEffect(() => {
    const check = () => runtime.dispatch([appIds.events.ratingHomeShown]);
    if (AppState.currentState !== "background") check();
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") check();
    });
    return () => subscription.remove();
  }, [runtime]);

  return visible ? <RatingSheet /> : null;
}

function RatingSheet() {
  const runtime = useRuntime();
  const opening = useSubscription(
    [appIds.subscriptions.ratingStoreOpening],
    "RatingSheet",
  );
  const { t, isRtl } = useI18n("RatingSheet");
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const compact = width < 360 || height < 640;
  const gutters = { paddingHorizontal: compact ? 18 : 24 };
  const dismiss = () => runtime.dispatch([appIds.events.ratingPromptDismissed]);
  const paragraph = [
    compact ? styles.smallParagraph : styles.paragraph,
    { color: colors.textColor },
  ];

  return (
    <Modal
      transparent
      animationType="fade"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={dismiss}
    >
      <View
        style={[
          styles.overlay,
          {
            direction: isRtl ? "rtl" : "ltr",
            paddingTop: insets.top + 12,
            paddingBottom: insets.bottom + 12,
            paddingLeft: insets.left + 12,
            paddingRight: insets.right + 12,
          },
        ]}
      >
        <Pressable
          accessible={false}
          style={StyleSheet.absoluteFill}
          onPress={dismiss}
        />
        <View
          accessibilityViewIsModal
          onAccessibilityEscape={dismiss}
          style={[styles.sheet, { backgroundColor: colors.surfaceColor }]}
        >
          <ScrollView
            contentContainerStyle={[
              compact ? styles.smallContent : styles.content,
              gutters,
            ]}
            overScrollMode="never"
          >
            <Text
              accessibilityRole="header"
              textBreakStrategy="balanced"
              style={[
                styles.title,
                { color: colors.textColor, fontSize: compact ? 20 : 22 },
              ]}
            >
              {t("ratingTitle")}
            </Text>
            <Text style={paragraph}>{t("ratingStory")}</Text>
            <Text style={paragraph}>{t("ratingThanks")}</Text>
            <View>
              <Text style={paragraph}>{t("ratingWish")}</Text>
              <AuthorName />
            </View>
          </ScrollView>
          <View style={[styles.actions, gutters]}>
            <TouchableOpacity
              accessibilityRole="link"
              accessibilityState={{ busy: opening, disabled: opening }}
              activeOpacity={0.8}
              disabled={opening}
              onPress={() =>
                runtime.dispatch([appIds.events.ratingStoreRequested])
              }
              style={[styles.button, { backgroundColor: colors.primaryColor }]}
            >
              <Text
                style={[styles.buttonText, { color: colors.primaryTextColor }]}
              >
                {t("rateApp")}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              accessibilityRole="button"
              activeOpacity={0.7}
              onPress={dismiss}
              style={styles.later}
            >
              <Text
                style={[styles.laterText, { color: colors.textMutedColor }]}
              >
                {t("ratingLater")}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    alignItems: "center",
    justifyContent: "flex-end",
    backgroundColor: "rgba(8, 24, 17, 0.48)",
  },
  sheet: {
    width: "100%",
    maxWidth: 500,
    maxHeight: "100%",
    overflow: "hidden",
    borderRadius: 28,
  },
  content: { paddingTop: 26, paddingBottom: 8, gap: 16 },
  smallContent: { paddingTop: 20, paddingBottom: 6, gap: 12 },
  title: { lineHeight: 29, fontWeight: "800" },
  paragraph: { fontSize: 16, lineHeight: 23 },
  smallParagraph: { fontSize: 15, lineHeight: 21 },
  signature: { fontFamily: "cursive", fontSize: 26, lineHeight: 36 },
  actions: { paddingVertical: 8 },
  button: {
    minHeight: 54,
    justifyContent: "center",
    borderRadius: 17,
    padding: 12,
  },
  buttonText: { fontSize: 16, fontWeight: "800", textAlign: "center" },
  later: { minHeight: 52, justifyContent: "center", paddingVertical: 10 },
  laterText: { fontSize: 15, fontWeight: "600", textAlign: "center" },
});
