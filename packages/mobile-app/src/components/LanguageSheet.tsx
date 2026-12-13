import { useMemo } from "react";
import {
  Animated,
  Modal,
  PanResponder,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useAnimatedValue,
  useWindowDimensions,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  appIds,
  LANGUAGES,
  useRuntime,
  type AppLanguage,
} from "@ebtest/shared/uklad";
import { useI18n } from "../i18n";
import { useColors } from "../theme";
import { CheckIcon } from "./Icons";

const languages = Object.entries(LANGUAGES) as [AppLanguage, string][];

export function LanguageSheet({ onClose }: { onClose: () => void }) {
  const runtime = useRuntime();
  const colors = useColors();
  const { t, isRtl, language } = useI18n("LanguageSheet");
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const twoColumns = width >= 480 && height < 480;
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
      onPanResponderMove: (_, { dy }) => translateY.setValue(Math.max(0, dy)),
      onPanResponderRelease: (_, { dy, vy }) => {
        if (dy > 80 || vy > 0.8) onClose();
        else reset();
      },
      onPanResponderTerminate: reset,
    });
  }, [onClose, translateY]);

  return (
    <Modal
      transparent
      statusBarTranslucent
      navigationBarTranslucent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View
        style={[
          styles.root,
          {
            paddingTop: insets.top,
            paddingLeft: insets.left,
            paddingRight: insets.right,
            direction: isRtl ? "rtl" : "ltr",
          },
        ]}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t("cancel")}
          style={StyleSheet.absoluteFill}
          onPress={onClose}
        />
        <Animated.View
          style={[
            styles.sheet,
            {
              backgroundColor: colors.surfaceColor,
              paddingBottom: insets.bottom + 12,
              transform: [{ translateY }],
            },
          ]}
        >
          <View {...drag.panHandlers} style={styles.header}>
            <View
              style={[styles.handle, { backgroundColor: colors.borderColor }]}
            />
            <Text
              accessibilityRole="header"
              style={[styles.title, { color: colors.textColor }]}
            >
              {t("language")}
            </Text>
          </View>
          <ScrollView
            style={styles.list}
            contentContainerStyle={twoColumns && styles.grid}
            accessibilityRole="radiogroup"
          >
            {languages.map(([code, label]) => {
              const checked = language === code;
              return (
                <Pressable
                  accessibilityRole="radio"
                  accessibilityLabel={label}
                  accessibilityState={{ checked }}
                  android_ripple={{ color: colors.primaryPale }}
                  key={code}
                  onPress={() => {
                    runtime.dispatch([
                      appIds.events.preferencesLanguageSelected,
                      code,
                    ]);
                    onClose();
                  }}
                  style={[
                    styles.option,
                    twoColumns && styles.halfWidth,
                    checked && { backgroundColor: colors.primaryPale },
                  ]}
                >
                  <Text
                    style={[
                      styles.label,
                      {
                        color: checked ? colors.successColor : colors.textColor,
                      },
                      checked && styles.selected,
                    ]}
                  >
                    {label}
                  </Text>
                  {checked && (
                    <CheckIcon color={colors.primaryColor} size={22} />
                  )}
                </Pressable>
              );
            })}
          </ScrollView>
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    justifyContent: "flex-end",
    backgroundColor: "rgba(5, 18, 12, 0.48)",
  },
  sheet: {
    width: "100%",
    maxWidth: 600,
    maxHeight: "95%",
    alignSelf: "center",
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 12,
  },
  header: { alignItems: "center", gap: 16, paddingTop: 10, paddingBottom: 12 },
  handle: { width: 40, height: 5, borderRadius: 3 },
  title: { fontSize: 19, fontWeight: "700" },
  list: { flexGrow: 0 },
  grid: { flexDirection: "row", flexWrap: "wrap" },
  halfWidth: { width: "50%" },
  option: {
    flexDirection: "row",
    alignItems: "center",
    minHeight: 52,
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 14,
    overflow: "hidden",
  },
  label: { flex: 1, fontSize: 16, fontWeight: "500" },
  selected: { fontWeight: "700" },
});
