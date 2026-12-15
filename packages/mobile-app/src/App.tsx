import { useEffect, useState } from "react";
import {
  Animated,
  Button,
  Easing,
  Platform,
  StatusBar,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
  useAnimatedValue,
} from "react-native";
import {
  SafeAreaProvider,
  useSafeAreaInsets,
} from "react-native-safe-area-context";
import {
  UkladProvider,
  appIds,
  useRuntime,
  useSubscription,
  type NavigationScreen,
} from "@ebtest/shared/uklad";
import type { MobileApp, MobileHydrationResult } from "./bootstrap";
import { MobileImagesProvider, type MobileImages } from "./assets";
import { useColors, type Colors } from "./theme";
import { QuestionView } from "./components/QuestionView";
import { HomeScreen } from "./components/HomeScreen";
import { SettingsScreen } from "./components/SettingsScreen";
import { OnboardingScreen } from "./components/OnboardingScreen";
import { RatingPrompt } from "./components/RatingPrompt";
import { AppBackground } from "./components/AppBackground";
import { useI18n } from "./i18n";
import { watchMobileBack } from "./hardware-back";
import { usePreparedScreens } from "./hooks/usePreparedScreens";

export interface AppProps {
  app: MobileApp;
  images: MobileImages;
  /** The initial screen or the restore error is ready to display. */
  onReady?: () => void;
}

const SCREEN_POSITION: Record<NavigationScreen, number> = {
  settings: 0,
  home: 1,
  questions: 2,
};

export function AppContent({
  interactive = true,
}: { interactive?: boolean } = {}) {
  const runtime = useRuntime();
  const questionsLoaded = useSubscription(
    [appIds.subscriptions.questionsLoaded],
    "App",
  );
  const activeScreen = useSubscription(
    [appIds.subscriptions.navigationActiveScreen],
    "App",
  );
  const selectedLand = useSubscription(
    [appIds.subscriptions.preferencesSelectedLand],
    "App",
  );
  const themeColors = useColors();
  const { isRtl } = useI18n("App");
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const screenProgress = useAnimatedValue(SCREEN_POSITION[activeScreen]);
  const [settledScreen, setSettledScreen] = useState(activeScreen);
  const prepared = usePreparedScreens(
    activeScreen,
    interactive &&
      questionsLoaded &&
      selectedLand !== null &&
      settledScreen === "home",
  );

  const canGoBack =
    interactive &&
    questionsLoaded &&
    selectedLand !== null &&
    activeScreen !== "home";

  useEffect(() => watchMobileBack(runtime, canGoBack), [runtime, canGoBack]);

  useEffect(() => {
    screenProgress.stopAnimation();
    Animated.timing(screenProgress, {
      toValue: SCREEN_POSITION[activeScreen],
      duration: 520,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start(({ finished }) => {
      if (finished) setSettledScreen(activeScreen);
    });
    return () => screenProgress.stopAnimation();
  }, [activeScreen, screenProgress]);

  const styleSheet = styles(themeColors, insets);
  if (!interactive || !questionsLoaded) return <AppBackground />;

  if (selectedLand === null) {
    return (
      <View
        style={[styleSheet.appContainer, { direction: isRtl ? "rtl" : "ltr" }]}
      >
        <StatusBar animated />
        <AppBackground />
        <OnboardingScreen />
      </View>
    );
  }

  const translateY = screenProgress.interpolate({
    inputRange: [0, 1, 2],
    outputRange: [0, -height, -height * 2],
  });

  return (
    <View
      style={[styleSheet.appContainer, { direction: isRtl ? "rtl" : "ltr" }]}
    >
      <StatusBar animated />
      <AppBackground />
      <Animated.View
        style={[
          styleSheet.screenRail,
          { height: height * 3, transform: [{ translateY }] },
        ]}
      >
        <View
          accessibilityElementsHidden={activeScreen !== "settings"}
          importantForAccessibility={
            activeScreen === "settings" ? "auto" : "no-hide-descendants"
          }
          pointerEvents={activeScreen === "settings" ? "auto" : "none"}
          style={[styleSheet.screen, styleSheet.settingsScreen, { height }]}
        >
          {prepared.settings && <SettingsScreen />}
        </View>
        <View
          accessibilityElementsHidden={activeScreen !== "home"}
          importantForAccessibility={
            activeScreen === "home" ? "auto" : "no-hide-descendants"
          }
          pointerEvents={activeScreen === "home" ? "auto" : "none"}
          style={[styleSheet.screen, styleSheet.homeScreen, { height }]}
        >
          <HomeScreen />
        </View>
        <View
          accessibilityElementsHidden={activeScreen !== "questions"}
          importantForAccessibility={
            activeScreen === "questions" ? "auto" : "no-hide-descendants"
          }
          pointerEvents={activeScreen === "questions" ? "auto" : "none"}
          style={[styleSheet.screen, styleSheet.practiceScreen, { height }]}
        >
          {prepared.questions && <QuestionView />}
        </View>
      </Animated.View>
      {Platform.OS === "android" &&
        activeScreen === "home" &&
        settledScreen === "home" && <RatingPrompt />}
    </View>
  );
}

type HydrationViewState =
  | { readonly status: "loading" }
  | { readonly status: "ready" }
  | { readonly status: "failed"; readonly error: unknown };

function resultToState(result: MobileHydrationResult): HydrationViewState {
  if (result.ok === false) {
    return { status: "failed", error: result.error };
  }
  return { status: "ready" };
}

function MobileHydrationGate({
  app,
  onReady,
}: Pick<AppProps, "app" | "onReady">) {
  const { t } = useI18n("MobileHydrationGate");
  const [state, setState] = useState<HydrationViewState>({
    status: "loading",
  });

  useEffect(() => {
    let mounted = true;
    const handleResult = (result: MobileHydrationResult) => {
      if (mounted) setState(resultToState(result));
    };
    const handleUnexpectedFailure = (error: unknown) => {
      handleResult({ ok: false, error });
    };

    void app.hydration.then(handleResult, handleUnexpectedFailure);
    return () => {
      mounted = false;
    };
  }, [app]);

  useEffect(() => {
    if (state.status !== "loading") onReady?.();
  }, [state.status, onReady]);

  const retry = () => {
    setState({ status: "loading" });
    void app.retryHydration().then(
      (result) => setState(resultToState(result)),
      (error) => setState({ status: "failed", error }),
    );
  };

  if (state.status === "failed") {
    return (
      <View
        style={hydrationStyles.container}
        accessibilityLiveRegion="assertive"
      >
        <Text style={hydrationStyles.message}>{t("restoreError")}</Text>
        <Button title={t("retry")} onPress={retry} />
      </View>
    );
  }

  return <AppContent interactive={state.status === "ready"} />;
}

function App({ app, images, onReady }: AppProps) {
  return (
    <UkladProvider runtime={app.runtime}>
      <MobileImagesProvider images={images}>
        <SafeAreaProvider>
          <MobileHydrationGate app={app} onReady={onReady} />
        </SafeAreaProvider>
      </MobileImagesProvider>
    </UkladProvider>
  );
}

const hydrationStyles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
  },
  message: {
    marginBottom: 16,
    textAlign: "center",
  },
});

const styles = (
  colors: Colors,
  insets: { top: number; bottom: number; left: number; right: number },
) =>
  StyleSheet.create({
    appContainer: {
      flex: 1,
      backgroundColor: colors.pageColor,
      overflow: "hidden",
    },
    screenRail: {
      width: "100%",
    },
    screen: {
      width: "100%",
      paddingLeft: insets.left,
      paddingRight: insets.right,
      paddingBottom: insets.bottom,
      backgroundColor: "transparent",
    },
    homeScreen: {
      paddingTop: 0,
    },
    settingsScreen: {
      paddingTop: 0,
    },
    practiceScreen: {
      paddingTop: insets.top,
    },
  });

export default App;
