// @vitest-environment jsdom
import { act, createElement, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { Linking } from "react-native";
import { expect, it, onTestFinished, vi } from "vitest";
import { createUkladTestHarness } from "@ukladjs/core/testing";
import {
  appIds,
  createAppRuntime,
  LANGUAGES,
  registerSharedModules,
  UkladProvider,
} from "@ebtest/shared/uklad";
import { SettingsScreen } from "../src/components/SettingsScreen.android";
import { translate } from "../src/i18n";
import { registerMobilePlatform } from "../src/platform";
import { fixtureQuestions } from "./fixtures/questions";

type Children = { children: ReactNode };
type Action = Children & {
  accessibilityLabel?: string;
  accessibilityRole: string;
  accessibilityState?: { checked: boolean };
  onPress: () => void;
};

// Keep the real screen and runtime. Only replace native rendering and input.
vi.mock("react-native", async (importOriginal) => {
  const content = ({ children }: Children) => children;
  const button = (props: Action) =>
    createElement("button", {
      role: props.accessibilityRole,
      "aria-label": props.accessibilityLabel,
      "aria-checked": props.accessibilityState?.checked,
      onClick: props.onPress,
      children: props.children,
    });
  return {
    ...(await importOriginal<typeof import("react-native")>()),
    StyleSheet: { create: (styles: unknown) => styles },
    View: content,
    Text: content,
    ScrollView: content,
    Animated: { View: content },
    useAnimatedValue: () => 0,
    PanResponder: { create: () => ({ panHandlers: {} }) },
    useWindowDimensions: () => ({ width: 360, height: 720 }),
    Pressable: button,
    TouchableOpacity: button,
    Linking: { openURL: vi.fn() },
    Modal: ({
      children,
      onRequestClose,
    }: Children & { onRequestClose: () => void }) =>
      createElement(
        "section",
        { role: "dialog", onKeyDown: onRequestClose },
        children,
      ),
  };
});
vi.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
  SafeAreaProvider: ({ children }: Children) => children,
  SafeAreaView: ({ children }: Children) => children,
}));
vi.mock("react-native-svg", () => ({
  default: () => null,
  Circle: () => null,
  G: () => null,
  Line: () => null,
  Path: () => null,
  Rect: () => null,
  Text: () => null,
}));

function setup() {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const runtime = createAppRuntime({ initialQuestions: fixtureQuestions });
  registerSharedModules(runtime);
  registerMobilePlatform(runtime, {
    questions: fixtureQuestions,
    applySystemBarTheme: vi.fn(),
  });
  const harness = createUkladTestHarness(runtime);
  harness.dispatchSync([appIds.events.preferencesLandSelected, "Berlin"]);
  harness.dispatchSync([appIds.events.navigationSettingsOpened]);
  const container = document.createElement("div");
  const root = createRoot(container);
  onTestFinished(() => {
    act(() => root.unmount());
    runtime.dispose();
    vi.unstubAllGlobals();
    vi.clearAllMocks();
  });
  act(() => {
    root.render(
      createElement(UkladProvider, {
        runtime,
        children: createElement(SettingsScreen),
      }),
    );
  });
  const dialog = () => container.querySelector('[role="dialog"]');
  const back = () =>
    act(async () => {
      dialog()!.dispatchEvent(new KeyboardEvent("keydown", { bubbles: true }));
      await harness.flush();
    });
  const press = (label: string) =>
    act(async () => {
      const target = Array.from(container.querySelectorAll("button")).find(
        (node) =>
          (node.getAttribute("aria-label") ?? node.textContent) === label,
      );
      expect(target, label).toBeDefined();
      target!.click();
      await harness.flush();
    });
  return { container, harness, dialog, back, press };
}

it("orders the settings without repeating headings or showing descriptions", () => {
  const { container } = setup();
  const labels = Array.from(
    container.querySelectorAll("button"),
    (node) => node.getAttribute("aria-label") ?? node.textContent,
  );
  expect(labels).toEqual([
    "Back to home",
    "Federal state, Berlin",
    "Language, English",
    "System",
    "Light",
    "Dark",
    "About this app",
    "Clear progress",
  ]);
  for (const key of [
    "federalStateValue",
    "federalStateDescription",
    "languageDescription",
    "appearanceDescription",
    "systemDescription",
    "lightDescription",
    "darkDescription",
    "appearanceFooter",
    "independentApp",
    "onDeviceData",
  ] as const) {
    expect(container.textContent).not.toContain(translate("en", key));
  }
});

it("keeps the language list out of settings and applies a single tap", async () => {
  const { container, dialog, press, harness, back } = setup();
  expect(container.textContent).not.toContain("Deutsch");
  await press("Language, English");
  expect(
    Array.from(
      dialog()!.querySelectorAll('[role="radio"]'),
      (node) => node.textContent,
    ),
  ).toEqual(Object.values(LANGUAGES));
  await back();
  expect(dialog()).toBeNull();
  await press("Language, English");
  await press("Русский");
  expect(dialog()).toBeNull();
  expect(harness.getState().preferencesSelectedLanguage).toBe("ru");
  expect(container.textContent).toContain("Настройки");
});

it("keeps the current Land and the three theme options on the main screen", async () => {
  const { container, press, harness, dialog } = setup();
  await press("Federal state, Berlin");
  await press("List view");
  await press("Bayern");
  await press("Close federal state selection");
  expect(dialog()).toBeNull();
  expect(container.textContent).toContain("Bayern");
  expect(container.querySelectorAll('[role="radio"]')).toHaveLength(3);
  await press("Dark");
  expect(container.querySelector('[aria-checked="true"]')?.textContent).toBe(
    "Dark",
  );
  expect(harness.getState().preferencesTheme).toBe("dark");
});

it("shows links only on About, offers a failed address and returns to settings on Back", async () => {
  const { container, press, dialog, harness, back } = setup();
  expect(container.querySelector('[role="link"]')).toBeNull();
  await press("About this app");
  expect(
    Array.from(
      dialog()!.querySelectorAll('[role="link"]'),
      (node) => node.textContent,
    ),
  ).toEqual([
    "Rate the app",
    "Privacy policy",
    "BAMF question catalogue (PDF)",
  ]);
  vi.mocked(Linking.openURL).mockResolvedValueOnce(undefined);
  await press("Rate the app");
  expect(Linking.openURL).toHaveBeenCalledWith(
    "market://details?id=org.ebtest",
  );
  await harness.flush();
  expect(harness.getState().ratingHistory).toBe("done");
  vi.mocked(Linking.openURL).mockRejectedValueOnce(new Error("No browser"));
  await press("Privacy policy");
  expect(dialog()!.textContent).toContain(
    "https://www.ebtest.org/privacy-policy.html",
  );
  await back();
  expect(dialog()).toBeNull();
  expect(harness.getState().navigationActiveScreen).toBe("settings");
});
