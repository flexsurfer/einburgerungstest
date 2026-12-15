// @vitest-environment jsdom
import {
  act,
  createElement,
  useImperativeHandle,
  useState,
  type ReactNode,
  type Ref,
} from "react";
import { createRoot } from "react-dom/client";
import {
  BackHandler,
  type GestureResponderEvent,
  PanResponder,
  type PanResponderGestureState,
  Platform,
  type ScrollViewProps,
} from "react-native";
import { expect, it, onTestFinished, vi } from "vitest";
import { createUkladTestHarness } from "@ukladjs/core/testing";
import {
  appIds,
  createAppRuntime,
  registerSharedModules,
  UkladProvider,
  type AppRuntime,
} from "@ebtest/shared/uklad";
import { QuestionView } from "../src/components/QuestionView";
import { registerMobilePlatform } from "../src/platform";
import { fixtureQuestions } from "./fixtures/questions";

let pending: (() => void) | undefined;
const cancel = vi.fn(() => {
  pending = undefined;
});
const schedule = vi.fn((task: () => void) => {
  pending = task;
  return cancel;
});
function prepareAll() {
  while (pending) {
    const task = pending;
    pending = undefined;
    act(task);
  }
}
vi.mock("../src/hooks/usePreparedScreens", () => ({
  schedulePreparation: (task: () => void) => schedule(task),
}));
vi.mock("../src/components/Header", () => ({ Header: () => "Header" }));
vi.mock("../src/components/QuestionCard", () => ({
  QuestionCard: ({ question }: { question: { globalIndex: number } }) =>
    createElement("article", null, question.globalIndex),
}));
vi.mock("../src/components/Icons", () => ({
  LeftArrow: () => null,
  RightArrow: () => null,
  DownArrow: () => null,
}));
vi.mock("../src/components/QuestionListView", () => ({
  QuestionListView: () => "Grid",
}));
vi.mock("../src/components/ExamResultScreen", () => ({
  ExamResultScreen: () => null,
}));
vi.mock("../src/components/ExamReviewModal", () => ({
  ExamReviewModal: () => null,
}));
vi.mock("react-native-safe-area-context", () => ({
  SafeAreaView: ({ children }: Children) => children,
  useSafeAreaInsets: () => ({ left: 0, right: 0 }),
}));

type Children = { children: ReactNode };
type Finish = (result: { finished: boolean }) => void;
type Transition = {
  duration?: number;
  toValue: number;
  useNativeDriver: boolean;
  complete?: Finish;
};
const animations: Transition[] = [];
const stop = vi.fn();
const stopAnimation = vi.fn();
const setValue = vi.fn();
const scrollTo = vi.fn();
let list: ScrollViewProps;
vi.mock("react-native", async (importOriginal) => {
  const animate = (_value: unknown, config: Transition) => ({
    start: (complete?: Finish) => {
      animations.push({ ...config, complete });
    },
    stop,
  });
  const view = ({
    children,
    pointerEvents,
    importantForAccessibility,
  }: Children & {
    pointerEvents?: string;
    importantForAccessibility?: string;
  }) =>
    createElement(
      "div",
      {
        inert: pointerEvents === "none",
        "aria-hidden": importantForAccessibility === "no-hide-descendants",
      },
      children,
    );
  const button = ({
    accessibilityLabel,
    children,
    onPress,
  }: {
    accessibilityLabel?: string;
    children: ReactNode;
    onPress: () => void;
  }) =>
    createElement(
      "button",
      { onClick: onPress },
      accessibilityLabel ?? children,
    );
  return {
    ...(await importOriginal<typeof import("react-native")>()),
    View: view,
    Text: view,
    Pressable: button,
    TouchableOpacity: button,
    Modal: ({ children }: Children) => createElement("dialog", null, children),
    StyleSheet: { create: (s: unknown) => s },
    useWindowDimensions: () => ({ width: 390, height: 840, fontScale: 1 }),
    PanResponder: { create: vi.fn(() => ({ panHandlers: {} })) },
    Easing: { out: vi.fn(), inOut: vi.fn() },
    useAnimatedValue: () =>
      useState(() => ({
        interpolate: vi.fn(),
        stopAnimation,
        setValue,
      }))[0],
    Animated: {
      View: view,
      timing: animate,
      spring: animate,
    },
    ScrollView(props: ScrollViewProps & { ref: Ref<unknown> }) {
      useImperativeHandle(props.ref, () => ({ scrollTo }));
      list = props;
      return createElement("section", null, props.children);
    },
  };
});

function setup() {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const back = vi.spyOn(BackHandler, "addEventListener");
  const runtime = createAppRuntime({ initialQuestions: fixtureQuestions });
  registerSharedModules(runtime);
  registerMobilePlatform(runtime, {
    questions: fixtureQuestions,
    applySystemBarTheme: vi.fn(),
  });
  const harness = createUkladTestHarness(runtime);
  harness.dispatchSync([appIds.events.preferencesLandSelected, "Berlin"]);
  harness.dispatchSync([appIds.events.navigationPracticeResumed]);
  const container = document.createElement("div");
  const root = createRoot(container);
  onTestFinished(() => {
    act(() => root.unmount());
    runtime.dispose();
    animations.length = 0;
    pending = undefined;
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    vi.clearAllMocks();
  });
  act(() => {
    root.render(
      createElement(UkladProvider, {
        runtime,
        children: createElement(QuestionView),
      }),
    );
  });
  const dispatch = (event: Parameters<AppRuntime["dispatch"]>[0]) =>
    act(() => {
      harness.dispatchSync(event);
    });
  const finish = (animation = animations.at(-1)!) =>
    act(async () => {
      animation.complete!({ finished: true });
      await harness.flush();
    });
  const pressNumber = () => {
    const number = [...container.querySelectorAll("button")].find((button) =>
      button.textContent?.includes(" of "),
    );
    expect(number).toBeDefined();
    number!.click();
  };
  const open = () =>
    act(async () => {
      pressNumber();
      await harness.flush();
    });
  return {
    container,
    harness,
    runtime,
    back,
    pressNumber,
    dispatch,
    open,
    finish,
  };
}

it("prepares only the first rows at idle and fades them during the native slide", async () => {
  const { container, harness, back, dispatch, pressNumber, finish } = setup();
  const header = [...container.querySelectorAll("button")].find(
    (button) => button.textContent === "Close question picker",
  )!;
  expect(header.closest("[aria-hidden=true][inert]")).not.toBeNull();
  expect(container.querySelector("section")).toBeNull();
  expect(back).not.toHaveBeenCalled();
  prepareAll();
  const grid = container.querySelector("section")!;
  expect(grid.closest("[aria-hidden=true][inert]")).not.toBeNull();
  expect(grid.children).toHaveLength(8);
  expect(animations).toHaveLength(0);
  dispatch([appIds.events.navigationQuestionSelected, 20]);
  dispatch([appIds.events.practiceQuestionAnswered, 21, 1]);
  const current = grid.querySelector("button");
  await act(async () => {
    pressNumber();
    expect(animations[0]).toMatchObject({
      duration: 300,
      toValue: 0,
      useNativeDriver: true,
    });
    pressNumber();
    await harness.flush();
  });
  expect(animations).toHaveLength(2);
  expect(harness.getState().navigationQuestionPickerVisible).toBe(true);
  expect(container.contains(header)).toBe(true);
  expect(header.closest("[inert]")).toBeNull();
  expect(container.querySelector("section")).toBe(grid);
  expect(animations[1]).toMatchObject({
    duration: 300,
    toValue: 1,
    useNativeDriver: true,
  });
  await finish(animations[0]);
  prepareAll();
  expect(grid.children).toHaveLength(8);
  expect(grid.textContent).toContain(
    "21, answered correctly, current question",
  );
  expect(list.removeClippedSubviews).toBe(false);
  await finish(animations[1]);
  prepareAll();
  expect(grid.children).toHaveLength(78);
  expect(grid.querySelectorAll("button")).toHaveLength(310);
  expect(grid.querySelectorAll("button")[20]).toBe(current);
  expect(scrollTo).not.toHaveBeenCalled();
});

it("starts immediately on an early tap and waits for both animations before growing the list", async () => {
  const { container, open, finish } = setup();
  await open();
  expect(animations).toHaveLength(1);
  expect(container.querySelector("section")).toBeNull();
  prepareAll();
  const grid = container.querySelector("section")!;
  expect(grid.children).toHaveLength(8);
  expect(animations[1]).toMatchObject({ toValue: 1, useNativeDriver: true });
  await finish(animations[1]);
  prepareAll();
  expect(grid.children).toHaveLength(8);
  await finish(animations[0]);
  prepareAll();
  expect(grid.children).toHaveLength(78);
});

it("keeps the grid through the slide out and releases it before reopening", async () => {
  const { container, harness, back, open, finish } = setup();
  prepareAll();
  await open();
  await finish(animations[0]);
  await finish(animations[1]);
  const grid = container.querySelector("section")!;
  expect(
    back.mock.calls[0][1]({ type: "hardwareBackPress", timeStamp: 0 }),
  ).toBe(true);
  expect(animations.at(-1)).toMatchObject({
    duration: 190,
    toValue: 1,
    useNativeDriver: true,
  });
  prepareAll();
  expect(grid.children).toHaveLength(8);
  expect(container.querySelector("section")).toBe(grid);
  await finish();
  expect(container.querySelector("section")).toBeNull();
  expect(stop).toHaveBeenCalled();
  expect(harness.getState().navigationActiveScreen).toBe("questions");
  expect(harness.getState().navigationQuestionPickerVisible).toBe(false);
  await open();
  expect(container.querySelector("section")).toBeNull();
  await finish();
  expect(animations.at(-1)).toMatchObject({
    toValue: 1,
    duration: 300,
    useNativeDriver: true,
  });
  expect(container.querySelector("section")).not.toBe(grid);
  expect(container.querySelector("section")!.children).toHaveLength(8);
});

it("cancels the immediate slide when Home wins the same batch as the opening press", async () => {
  const { runtime, harness, pressNumber, dispatch, open, finish, container } =
    setup();
  prepareAll();
  await act(async () => {
    pressNumber();
    runtime.dispatch([appIds.events.navigationHomeOpened]);
    await harness.flush();
  });
  const interrupted = animations[0];
  expect(interrupted).toMatchObject({ toValue: 0 });
  expect(harness.getState()).toMatchObject({
    navigationActiveScreen: "home",
    navigationQuestionPickerVisible: false,
  });
  expect(stopAnimation).toHaveBeenCalled();
  expect(setValue).toHaveBeenLastCalledWith(1);

  dispatch([appIds.events.navigationPracticeResumed]);
  prepareAll();
  await open();
  expect(animations[1]).toMatchObject({ toValue: 0 });
  await finish(interrupted);
  await finish(animations[2]);
  prepareAll();
  expect(container.querySelector("section")!.children).toHaveLength(8);
  await finish(animations[1]);
  prepareAll();
  expect(container.querySelector("section")!.children).toHaveLength(78);
});

it("handles Back during opening and ignores late completions after reopen or navigation", async () => {
  const { container, harness, back, open, finish, dispatch } = setup();
  await open();
  const first = animations[0];
  expect(
    back.mock.calls[0][1]({ type: "hardwareBackPress", timeStamp: 0 }),
  ).toBe(true);
  prepareAll();
  expect(container.querySelector("section")).toBeNull();
  await finish();
  expect(harness.getState().navigationQuestionPickerVisible).toBe(false);
  await open();
  const second = animations.at(-1)!;
  await finish(first);
  expect(container.querySelector("section")).toBeNull();
  dispatch([appIds.events.navigationHomeOpened]);
  await finish(second);
  expect(container.querySelector("section")).toBeNull();
  prepareAll();
  const preview = container.querySelector("section")!;
  expect(preview.closest("[aria-hidden=true][inert]")).not.toBeNull();
  expect(preview.children).toHaveLength(8);
});

it("waits for the sheet to spring back if a drag interrupts opening", async () => {
  const { container, open, finish } = setup();
  await open();
  const opening = animations[0];
  const [handle] = vi.mocked(PanResponder.create).mock.calls[0];
  const event = {} as GestureResponderEvent;
  const gesture = { dx: 0, dy: 10, vy: 0 } as PanResponderGestureState;
  act(() => {
    handle.onPanResponderGrant!(event, gesture);
    opening.complete!({ finished: false });
    handle.onPanResponderRelease!(event, gesture);
  });
  expect(animations[1]).toMatchObject({ toValue: 0, useNativeDriver: true });
  expect(container.querySelector("section")).toBeNull();
  await finish();
  expect(container.querySelector("section")!.children).toHaveLength(8);
});

it("updates the card on the first tap while the last row slides out", async () => {
  const { container, dispatch, harness, finish, open } = setup();
  prepareAll();
  dispatch([appIds.events.navigationQuestionSelected, 308]);
  await open();
  await finish(animations[0]);
  await finish(animations[1]);
  const buttons =
    container.querySelectorAll<HTMLButtonElement>("section button");
  expect(buttons).toHaveLength(30);
  expect(list.contentOffset).toEqual({ x: 0, y: 7 * 88 });
  expect(buttons[29].textContent).toContain("Question 310");
  await act(async () => {
    buttons[29].click();
    buttons[0].click();
    await harness.flush();
  });
  expect(animations).toHaveLength(3);
  expect(animations[2]).toMatchObject({
    duration: 190,
    toValue: 1,
    useNativeDriver: true,
  });
  expect(harness.getState().navigationCurrentQuestionIndex).toBe(309);
  expect(harness.getState().navigationQuestionPickerVisible).toBe(true);
  const card = container.querySelector("article")!;
  expect(card.textContent).toBe(String(harness.getState().practiceGlobalIndex));
  expect(card.closest("[aria-hidden=true][inert]")).not.toBeNull();
  expect(buttons[28].textContent).toContain("current question");
  expect(buttons[29].textContent).not.toContain("current question");
  await finish();
  expect(harness.getState().navigationCurrentQuestionIndex).toBe(309);
  expect(harness.getState().navigationQuestionPickerVisible).toBe(false);
  expect(container.querySelector("article")).toBe(card);
  expect(card.closest("[inert]")).toBeNull();
  prepareAll();
  await open();
  expect(
    container.querySelectorAll("section button")[29].textContent,
  ).toContain("current question");
});

it("keeps partially prepared rows in place and ignores a late close after navigation", async () => {
  const { container, dispatch, harness, finish, open } = setup();
  prepareAll();
  await open();
  await finish(animations[0]);
  await finish(animations[1]);
  const grid = container.querySelector("section")!;
  const before = grid.textContent;
  await act(async () => {
    grid.querySelectorAll("button")[20].click();
    await harness.flush();
  });
  const closing = animations.at(-1)!;
  prepareAll();
  expect(container.querySelector("article")!.textContent).toBe("21");
  expect(grid.textContent).toBe(before);
  expect(scrollTo).not.toHaveBeenCalled();
  dispatch([appIds.events.navigationHomeOpened]);
  dispatch([appIds.events.navigationPracticeResumed]);
  expect(harness.getState().navigationCurrentQuestionIndex).toBe(20);
  dispatch([appIds.events.navigationQuestionSelected, 3]);
  prepareAll();
  await open();
  await finish(closing);
  expect(harness.getState().navigationQuestionPickerVisible).toBe(true);
  expect(container.querySelector("article")!.textContent).toBe("4");
});

it("supports programmatic opening at a later selection in a short list", async () => {
  const { container, dispatch, finish } = setup();
  for (const id of [1, 3, 5, 7, 9]) {
    dispatch([appIds.events.practiceFavoriteToggled, id]);
  }
  dispatch([appIds.events.navigationCategorySelected, "favorites"]);
  dispatch([appIds.events.navigationQuestionSelected, 4]);
  prepareAll();
  schedule.mockClear();
  dispatch([appIds.events.navigationQuestionPickerShown, true]);
  await finish(animations[0]);
  await finish(animations[1]);
  expect(container.querySelectorAll("section button")).toHaveLength(5);
  expect(container.querySelector("section")!.children).toHaveLength(2);
  expect(container.textContent).toContain("Question 1 in this list");
  expect(container.textContent).toContain("Question 5 in this list");
  expect(schedule).not.toHaveBeenCalled();
});

it("updates the hidden rows when favorites and answers change before opening", async () => {
  const { container, dispatch, open, finish } = setup();
  for (const id of [3, 10, 12]) {
    dispatch([appIds.events.practiceFavoriteToggled, id]);
  }
  dispatch([appIds.events.navigationCategorySelected, "favorites"]);
  prepareAll();
  dispatch([appIds.events.practiceFavoriteToggled, 10]);
  dispatch([appIds.events.navigationQuestionSelected, 1]);
  dispatch([appIds.events.practiceQuestionAnswered, 12, 1]);
  await open();
  await finish(animations[0]);
  await finish(animations[1]);
  const buttons = container.querySelectorAll("section button");
  expect(buttons).toHaveLength(2);
  expect(buttons[1].textContent).toContain("Question 2 in this list");
  expect(buttons[1].textContent).toContain(
    "12, answered incorrectly, current question",
  );
});

it("keeps the native iOS modal on demand without the Android reveal sequence", async () => {
  vi.spyOn(Platform, "OS", "get").mockReturnValue("ios");
  const { container, open, back, harness } = setup();
  expect(container.querySelector("dialog")).toBeNull();
  await open();
  expect(container.querySelector("dialog section")).not.toBeNull();
  expect(animations).toHaveLength(0);
  expect(back).not.toHaveBeenCalled();
  await act(async () => {
    container.querySelectorAll<HTMLButtonElement>("section button")[1].click();
    await harness.flush();
  });
  expect(container.querySelector("article")!.textContent).toBe("2");
  expect(container.querySelector("dialog")).toBeNull();
  expect(animations).toHaveLength(0);
});
