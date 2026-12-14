import { Alert, Appearance, AppState, Linking, Platform } from "react-native";
import {
  appIds,
  createExamDeadlineTimer,
  registerAppModules,
  stateKeys,
  type AppRuntime,
  type ColorScheme,
  type DataKind,
  type QuestionInput,
  type Theme,
} from "@ebtest/shared/uklad";
import { translate } from "./i18n";

export interface MobilePlatform {
  /** Bundled content supplied by the host; treat it as read-only. */
  readonly questions: readonly QuestionInput[];
  applySystemBarTheme(theme: Theme): void | Promise<void>;
  getDeviceLanguage?(): string | null;
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function validateData(dataType: DataKind, data: unknown): void {
  if (dataType === "questions" && !Array.isArray(data)) {
    throw new Error("Questions data must be an array");
  }
}

function localDataFor(
  dataType: DataKind,
  platform: MobilePlatform,
): QuestionInput[] {
  if (dataType !== "questions") {
    throw new Error(`Unknown data type: ${String(dataType)}`);
  }
  const data = platform.questions;
  validateData(dataType, data);
  return [...data];
}

type MobileEffectRuntime = Pick<AppRuntime, "dispatch">;

const PLAY_STORE_ID = "org.ebtest";

async function openPlayStore(): Promise<boolean> {
  if (Platform.OS !== "android") return false;
  try {
    await Linking.openURL(`market://details?id=${PLAY_STORE_ID}`);
  } catch {
    try {
      await Linking.openURL(
        `https://play.google.com/store/apps/details?id=${PLAY_STORE_ID}`,
      );
    } catch {
      return false;
    }
  }
  return true;
}

function normalizeColorScheme(scheme: string | null | undefined): ColorScheme {
  return scheme === "light" || scheme === "dark" ? scheme : null;
}

/** Register the effects and coeffects supplied by the native host. */
export function registerMobilePlatform(
  runtime: AppRuntime,
  platform: MobilePlatform,
) {
  return registerAppModules(runtime, [
    (registrar) => {
      registrar.regCoeffect(
        appIds.coeffects.systemColorScheme,
        (): ColorScheme => normalizeColorScheme(Appearance.getColorScheme()),
      );
      registrar.regCoeffect(appIds.coeffects.systemNow, () => Date.now());

      registrar.regEvent(
        appIds.events.appInitialize,
        ({ draftState, coeffects: { system } }) => {
          const followsSystem = draftState[stateKeys.preferencesUseSystemTheme];
          const theme = followsSystem
            ? system || "light"
            : draftState[stateKeys.preferencesTheme];

          // Native views derive their colors from the Uklad theme root, so
          // mirror the initial system choice before the first render.
          if (followsSystem) {
            draftState[stateKeys.preferencesTheme] = theme;
          }

          return [[appIds.effects.uiSetBodyTheme, { theme }]];
        },
        { coeffects: { system: appIds.coeffects.systemColorScheme } },
      );

      const loadLocalData = (
        payload: { dataType: DataKind } = { dataType: "questions" },
        effectRuntime: MobileEffectRuntime,
      ) => {
        try {
          const data = localDataFor(payload.dataType, platform);
          effectRuntime.dispatch([appIds.events.questionsFetchSucceeded, data]);
        } catch (error) {
          effectRuntime.dispatch([
            appIds.events.questionsFetchFailed,
            errorMessage(error),
          ]);
        }
      };

      // Native ships bundled questions. Keep both effects registered so
      // shared request events remain platform-neutral.
      registrar.regEffect(appIds.effects.dataFetch, loadLocalData);
      registrar.regEffect(appIds.effects.dataLoadLocal, loadLocalData);

      // Native question screens mount at the navigation cursor. A delayed
      // scroll-to-top here would override a resumed session or a fold.
      registrar.regEffect(appIds.effects.uiScrollToTop, () => undefined);

      registrar.regEffect(
        appIds.effects.ratingOpenStore,
        ({ language }, effectRuntime) => {
          void openPlayStore().then((opened) => {
            effectRuntime.dispatch([appIds.events.ratingStoreFinished, opened]);
            if (!opened) {
              Alert.alert(
                translate(language, "rateApp"),
                translate(language, "ratingUnavailable"),
              );
            }
          });
        },
      );

      registrar.regEffect(
        appIds.effects.uiConfirmClear,
        ({ language }, effectRuntime) => {
          Alert.alert(
            translate(language, "clearProgress"),
            translate(language, "clearProgressMessage"),
            [
              { text: translate(language, "cancel"), style: "cancel" },
              {
                text: translate(language, "ok"),
                onPress: () =>
                  effectRuntime.dispatch([
                    appIds.events.practiceAnswersCleared,
                  ]),
              },
            ],
          );
        },
      );

      registrar.regEffect(
        appIds.effects.uiSetBodyTheme,
        ({ theme }: { theme: Theme }) => {
          void Promise.resolve(platform.applySystemBarTheme(theme)).catch(
            () => undefined,
          );
        },
      );

      // There is no document body in React Native. The event remains
      // registered because shared UI/navigation modules are reused.
      registrar.regEffect(appIds.effects.uiSetBodyOverflow, () => undefined);
      // Native navigation has no browser history to synchronize.
      registrar.regEffect(
        appIds.effects.navigationRouteChanged,
        () => undefined,
      );
      const deadline = createExamDeadlineTimer(runtime);
      registrar.regEffect(
        appIds.effects.testSessionSetDeadline,
        deadline.setDeadline,
      );
      const subscription = AppState.addEventListener("change", (state) => {
        if (state === "active") deadline.reconcile();
      });
      return () => {
        deadline.setDeadline(null);
        subscription.remove();
      };
    },
  ]);
}

/** Keep system-following theme in sync after persistence hydration. */
export function watchMobileSystemTheme(runtime: AppRuntime): () => void {
  if (typeof Appearance.addChangeListener !== "function") return () => {};

  const subscription = Appearance.addChangeListener(({ colorScheme }) => {
    runtime.dispatch([
      appIds.events.preferencesSystemThemeChanged,
      normalizeColorScheme(colorScheme),
    ]);
  });

  return () => subscription.remove();
}
