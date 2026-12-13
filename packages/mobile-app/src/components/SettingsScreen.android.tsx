import { memo, useState } from "react";
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import {
  SafeAreaProvider,
  SafeAreaView,
  useSafeAreaInsets,
} from "react-native-safe-area-context";
import {
  appIds,
  LANGUAGES,
  useRuntime,
  useSubscription,
} from "@ebtest/shared/uklad";
import { useI18n } from "../i18n";
import { backgroundImageWidth, HOME_IMAGE_ASPECT_RATIO } from "../layout";
import { useColors } from "../theme";
import { AboutLinks } from "./AboutLinks";
import {
  BuildingIcon,
  ChevronRight,
  ChevronUp,
  DeviceIcon,
  GlobeIcon,
  InfoIcon,
  MoonIcon,
  SunIcon,
  XCircleIcon,
} from "./Icons";
import { LandSelection } from "./LandSelection";
import { LanguageSheet } from "./LanguageSheet";

const THEMES = [
  ["system", DeviceIcon],
  ["light", SunIcon],
  ["dark", MoonIcon],
] as const;

type Panel = "land" | "language" | "about";

function SettingsRow({
  icon: Icon,
  label,
  value,
  onPress,
}: {
  icon: typeof BuildingIcon;
  label: string;
  value?: string;
  onPress: () => void;
}) {
  const colors = useColors();
  const { isRtl } = useI18n("SettingsRow");
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={value ? `${label}, ${value}` : label}
      android_ripple={{ color: colors.primaryPale }}
      onPress={onPress}
      style={styles.row}
    >
      <View style={[styles.icon, { backgroundColor: colors.primaryPale }]}>
        <Icon color={colors.primaryColor} size={22} />
      </View>
      <View style={styles.rowCopy}>
        <Text style={[styles.label, { color: colors.textColor }]}>{label}</Text>
        {value && (
          <Text style={[styles.value, { color: colors.textMutedColor }]}>
            {/* Let Android wrap long Land names at the hyphen. */}
            {value.replaceAll("-", "-\u200B")}
          </Text>
        )}
      </View>
      <ChevronRight color={colors.textMutedColor} isRtl={isRtl} />
    </Pressable>
  );
}

function ThemeSelector() {
  const runtime = useRuntime();
  const colors = useColors();
  const { t } = useI18n("ThemeSelector");
  const theme = useSubscription(
    [appIds.subscriptions.preferencesThemeSelection],
    "ThemeSelector",
  );

  return (
    <View>
      <Text
        accessibilityRole="header"
        style={[styles.heading, { color: colors.textColor }]}
      >
        {t("appearance")}
      </Text>
      <View
        accessibilityRole="radiogroup"
        accessibilityLabel={t("appearance")}
        style={[
          styles.card,
          styles.segments,
          {
            backgroundColor: colors.surfaceColor,
            borderColor: colors.borderColor,
          },
        ]}
      >
        {THEMES.map(([value, Icon]) => {
          const checked = theme === value;
          const color = checked
            ? colors.primaryTextColor
            : colors.textMutedColor;
          return (
            <Pressable
              key={value}
              accessibilityLabel={t(value)}
              accessibilityRole="radio"
              accessibilityState={{ checked }}
              android_ripple={{ color: colors.primaryPale }}
              onPress={() =>
                runtime.dispatch([
                  appIds.events.preferencesThemeSelected,
                  value,
                ])
              }
              style={[
                styles.segment,
                checked && { backgroundColor: colors.primaryColor },
              ]}
            >
              <Icon color={color} size={22} />
              <Text
                adjustsFontSizeToFit
                numberOfLines={1}
                style={[styles.segmentText, { color }]}
              >
                {t(value)}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export const SettingsScreen = memo(() => {
  const runtime = useRuntime();
  const { t, language } = useI18n("SettingsScreen");
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const land = useSubscription(
    [appIds.subscriptions.preferencesSelectedLand],
    "SettingsScreen",
  );
  const [panel, setPanel] = useState<Panel | null>(null);
  const closePanel = () => setPanel(null);
  const imageWidth = backgroundImageWidth(
    width - insets.left - insets.right,
    height,
  );
  const card = [
    styles.card,
    { backgroundColor: colors.surfaceColor, borderColor: colors.borderColor },
  ];

  return (
    <>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <View
          style={{
            minHeight: imageWidth / HOME_IMAGE_ASPECT_RATIO - 28,
            paddingTop: insets.top + 10,
            paddingBottom: 12,
          }}
        >
          <View style={styles.toolbar}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t("backToHome")}
              onPress={() =>
                runtime.dispatch([appIds.events.navigationHomeOpened])
              }
              style={styles.back}
            >
              <ChevronUp color={colors.primaryColor} size={25} />
            </Pressable>
            <Text
              accessibilityRole="header"
              style={[styles.title, { color: colors.textColor }]}
            >
              {t("settings")}
            </Text>
            <View style={styles.back} />
          </View>
        </View>
        <View style={styles.groups}>
          <View style={card}>
            <SettingsRow
              icon={BuildingIcon}
              label={t("federalState")}
              value={land ?? t("chooseFederalState")}
              onPress={() => setPanel("land")}
            />
            <View
              style={[styles.divider, { backgroundColor: colors.borderColor }]}
            />
            <SettingsRow
              icon={GlobeIcon}
              label={t("language")}
              value={LANGUAGES[language]}
              onPress={() => setPanel("language")}
            />
          </View>
          <ThemeSelector />
          <View style={card}>
            <SettingsRow
              icon={InfoIcon}
              label={t("aboutApp")}
              onPress={() => setPanel("about")}
            />
          </View>
          <Pressable
            accessibilityRole="button"
            android_ripple={{ color: colors.errorLight }}
            onPress={() =>
              runtime.dispatch([appIds.events.practiceClearAnswersRequested])
            }
            style={styles.reset}
          >
            <XCircleIcon color={colors.errorColor} size={20} />
            <Text style={[styles.label, { color: colors.errorColor }]}>
              {t("clearProgress")}
            </Text>
          </Pressable>
        </View>
      </ScrollView>

      {panel === "language" && <LanguageSheet onClose={closePanel} />}
      {panel === "land" && (
        <SettingsPage title={t("federalState")} onClose={closePanel} done>
          <LandSelection
            selectedLand={land}
            onSelect={(next) =>
              runtime.dispatch([appIds.events.preferencesLandSelected, next])
            }
          />
        </SettingsPage>
      )}
      {panel === "about" && <AboutScreen onClose={closePanel} />}
    </>
  );
});

function AboutScreen({ onClose }: { onClose: () => void }) {
  const { t } = useI18n("AboutScreen");
  const colors = useColors();
  return (
    <SettingsPage title={t("aboutApp")} onClose={onClose}>
      <View style={styles.about}>
        <Text style={[styles.appName, { color: colors.textColor }]}>
          Einbürgerungstest
        </Text>
        <Text style={[styles.paragraph, { color: colors.textColor }]}>
          {t("independentApp")}
        </Text>
        <Text style={[styles.paragraph, { color: colors.textColor }]}>
          {t("onDeviceData")}
        </Text>
      </View>
      <AboutLinks />
    </SettingsPage>
  );
}

function SettingsPage({
  title,
  onClose,
  done = false,
  children,
}: {
  title: string;
  onClose: () => void;
  done?: boolean;
  children: React.ReactNode;
}) {
  const { t, isRtl } = useI18n("SettingsPage");
  const colors = useColors();
  return (
    <Modal
      animationType="slide"
      onRequestClose={onClose}
      statusBarTranslucent
      navigationBarTranslucent
    >
      <SafeAreaProvider style={{ backgroundColor: colors.pageColor }}>
        <SafeAreaView style={{ flex: 1, direction: isRtl ? "rtl" : "ltr" }}>
          <View
            style={[
              styles.toolbar,
              styles.pageToolbar,
              { borderBottomColor: colors.borderColor },
            ]}
          >
            <Pressable
              accessibilityLabel={t("settings")}
              accessibilityRole="button"
              onPress={onClose}
              style={styles.back}
            >
              <ChevronRight
                color={colors.primaryColor}
                size={24}
                isRtl={!isRtl}
              />
            </Pressable>
            <Text
              accessibilityRole="header"
              style={[styles.pageTitle, { color: colors.textColor }]}
            >
              {title}
            </Text>
            {done && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t("closeFederalState")}
                onPress={onClose}
                style={styles.done}
              >
                <Text style={[styles.label, { color: colors.primaryColor }]}>
                  {t("done")}
                </Text>
              </Pressable>
            )}
          </View>
          <ScrollView
            contentContainerStyle={[styles.content, styles.pageContent]}
          >
            {children}
          </ScrollView>
        </SafeAreaView>
      </SafeAreaProvider>
    </Modal>
  );
}

const styles = StyleSheet.create({
  content: {
    width: "100%",
    maxWidth: 680,
    alignSelf: "center",
    paddingHorizontal: 18,
    paddingBottom: 24,
  },
  toolbar: {
    minHeight: 56,
    flexDirection: "row",
    alignItems: "center",
  },
  back: { width: 48, height: 48, justifyContent: "center" },
  title: { flex: 1, textAlign: "center", fontSize: 19, fontWeight: "500" },
  groups: { gap: 20 },
  card: { borderWidth: 1, borderRadius: 18, overflow: "hidden" },
  row: {
    minHeight: 64,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  icon: {
    width: 36,
    height: 36,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 11,
  },
  rowCopy: {
    flex: 1,
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "space-between",
    columnGap: 10,
    rowGap: 2,
  },
  label: { fontSize: 15, lineHeight: 21, fontWeight: "600", flexShrink: 1 },
  value: { fontSize: 14, lineHeight: 20, flexShrink: 1 },
  divider: { height: 1, marginStart: 60 },
  heading: {
    fontSize: 17,
    fontWeight: "700",
    marginStart: 2,
    marginBottom: 10,
  },
  segments: { flexDirection: "row", padding: 4 },
  segment: {
    flex: 1,
    minHeight: 64,
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
    paddingHorizontal: 6,
    paddingVertical: 8,
    borderRadius: 14,
    overflow: "hidden",
  },
  segmentText: {
    fontSize: 13,
    lineHeight: 18,
    textAlign: "center",
    fontWeight: "600",
  },
  reset: {
    alignSelf: "center",
    minHeight: 48,
    paddingHorizontal: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 24,
    overflow: "hidden",
    gap: 8,
  },
  pageToolbar: {
    paddingHorizontal: 18,
    borderBottomWidth: 1,
    paddingVertical: 4,
  },
  pageTitle: { flex: 1, fontSize: 19, fontWeight: "600" },
  done: { minHeight: 48, justifyContent: "center", paddingStart: 10 },
  pageContent: { paddingTop: 16 },
  about: { gap: 14, marginBottom: 24, paddingHorizontal: 4, paddingTop: 8 },
  appName: { fontSize: 22, fontWeight: "700" },
  paragraph: { fontSize: 15, lineHeight: 23 },
});
