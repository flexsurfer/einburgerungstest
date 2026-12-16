import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { appIds, useRuntime } from "@ebtest/shared/uklad";
import { useI18n } from "../i18n";
import { useColors } from "../theme";

export function ExamExitDialog() {
  const runtime = useRuntime();
  const { t, isRtl } = useI18n("ExamExitDialog");
  const colors = useColors();
  const stay = () =>
    runtime.dispatch([appIds.events.navigationExamExitDecided, false]);
  const leave = () =>
    runtime.dispatch([appIds.events.navigationExamExitDecided, true]);

  return (
    <Modal
      transparent
      animationType="fade"
      supportedOrientations={["portrait", "landscape"]}
      onRequestClose={stay}
    >
      <View style={[styles.overlay, { direction: isRtl ? "rtl" : "ltr" }]}>
        <Pressable
          accessible={false}
          style={StyleSheet.absoluteFill}
          onPress={stay}
        />
        <View
          accessibilityViewIsModal
          onAccessibilityEscape={stay}
          style={[styles.dialog, { backgroundColor: colors.surfaceColor }]}
        >
          <ScrollView contentContainerStyle={styles.content} bounces={false}>
            <Text
              accessibilityRole="header"
              style={[styles.title, { color: colors.textColor }]}
            >
              {t("leaveExamTitle")}
            </Text>
            <Text style={[styles.message, { color: colors.textMutedColor }]}>
              {t("leaveExamMessage")}
            </Text>
            <TouchableOpacity
              accessibilityRole="button"
              onPress={stay}
              style={[styles.button, { backgroundColor: colors.primaryColor }]}
            >
              <Text style={[styles.label, { color: colors.primaryTextColor }]}>
                {t("continue")}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              accessibilityRole="button"
              onPress={leave}
              style={styles.button}
            >
              <Text style={[styles.label, { color: colors.errorColor }]}>
                {t("leaveExam")}
              </Text>
            </TouchableOpacity>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
    backgroundColor: "rgba(5, 18, 12, 0.48)",
  },
  dialog: {
    width: "100%",
    maxWidth: 400,
    maxHeight: "100%",
    borderRadius: 24,
    overflow: "hidden",
  },
  content: { padding: 24, paddingBottom: 12, gap: 8 },
  title: { fontSize: 21, fontWeight: "700" },
  message: { fontSize: 16, lineHeight: 23, marginBottom: 12 },
  button: {
    minHeight: 48,
    justifyContent: "center",
    borderRadius: 14,
    padding: 12,
  },
  label: { fontSize: 16, fontWeight: "700", textAlign: "center" },
});
