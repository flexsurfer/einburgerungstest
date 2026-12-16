// @vitest-environment jsdom
import {
  act,
  createContext,
  createElement,
  useContext,
  useImperativeHandle,
  type ReactNode,
  type Ref,
} from "react";
import { createRoot } from "react-dom/client";
import type { FlatListProps, GestureResponderEvent } from "react-native";
import { afterEach, expect, it, onTestFinished, vi } from "vitest";
import { createUkladTestHarness } from "@ukladjs/core/testing";
import {
  appIds,
  createAppRuntime,
  registerSharedModules,
  UkladProvider,
  type AppRuntime,
  type Question,
} from "@ebtest/shared/uklad";
import { QuestionView } from "../src/components/QuestionView";
import { registerMobilePlatform } from "../src/platform";
import { fixtureQuestions } from "./fixtures/questions";

// Keep React mounting and Uklad navigation real, and drive native list events.
const WindowWidth = createContext(768);
const scrollToIndex = vi.fn();
let list: FlatListProps<Question>;
type Children = { children: ReactNode };
type Action = Children & {
  accessibilityLabel?: string;
  accessibilityState?: { selected?: boolean };
  onPress: () => void;
  disabled?: boolean;
};
vi.mock("react-native", async (importOriginal) => ({
  ...(await importOriginal<typeof import("react-native")>()),
  View: ({ children }: Children) => children,
  Text: ({ children }: Children) => children,
  ScrollView: ({ children }: Children) =>
    createElement("article", null, children),
  Pressable: () => null,
  Modal: ({ children }: Children) => createElement("dialog", null, children),
  TouchableOpacity: (props: Action) =>
    createElement("button", {
      "aria-label": props.accessibilityLabel,
      "aria-pressed": props.accessibilityState?.selected,
      disabled: props.disabled,
      onClick: props.onPress,
      children: props.children,
    }),
  StyleSheet: { create: (styles: unknown) => styles },
  useWindowDimensions: () => ({
    width: useContext(WindowWidth),
    height: 960,
    fontScale: 1,
  }),
  FlatList(props: FlatListProps<Question> & { ref: Ref<unknown> }) {
    useImperativeHandle(props.ref, () => ({ scrollToIndex }));
    list = props;
    return createElement("section");
  },
}));
vi.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ left: 0, right: 0 }),
}));
vi.mock("react-native-svg", () => ({
  default: () => null,
  Circle: () => null,
  Path: () => null,
}));
vi.mock("../src/assets", () => ({ useMobileImages: () => ({}) }));
vi.mock("../src/components/QuestionPicker", () => ({
  QuestionPicker: () => createElement("dialog"),
}));
vi.mock("../src/components/ExamResultScreen", () => ({
  ExamResultScreen: () => "Exam results",
}));
vi.mock("../src/components/ExamReviewModal", () => ({
  ExamReviewModal: () => null,
}));

afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

async function setup() {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const runtime = createAppRuntime({ initialQuestions: fixtureQuestions });
  registerSharedModules(runtime);
  registerMobilePlatform(runtime, {
    questions: fixtureQuestions,
    applySystemBarTheme: vi.fn(),
  });
  const harness = createUkladTestHarness(runtime);
  const container = document.createElement("div");
  const root = createRoot(container);
  const dispatch = (event: Parameters<AppRuntime["dispatch"]>[0]) =>
    act(async () => {
      runtime.dispatch(event);
      await harness.flush();
    });
  await dispatch([appIds.events.preferencesLandSelected, "Bayern"]);
  const mount = (width = 768, key = "screen") =>
    act(() => {
      root.render(
        createElement(UkladProvider, {
          runtime,
          children: createElement(
            WindowWidth,
            { value: width },
            createElement(QuestionView, { key }),
          ),
        }),
      );
    });
  onTestFinished(() => {
    act(() => root.unmount());
    runtime.dispose();
  });
  const button = (label: string) =>
    Array.from(container.querySelectorAll("button")).find(
      (item) => (item.getAttribute("aria-label") ?? item.textContent) === label,
    ) ?? null;
  const press = (label: string) =>
    act(async () => {
      expect(button(label), label).not.toBeNull();
      button(label)!.click();
      await harness.flush();
    });
  return { container, harness, mount, dispatch, button, press };
}

it("opens a card on every visit and keeps the selected question when switching layouts", async () => {
  const { dispatch, mount, container, button, press } = await setup();
  await mount(1024);
  await dispatch([appIds.events.navigationPracticeResumed]);
  expect(container.querySelector("section")).toBeNull();
  expect(button("One question at a time")?.getAttribute("aria-pressed")).toBe(
    "true",
  );
  await press("Next question");
  await press("Answer A");
  await press("Question grid");
  expect(button("Question grid")?.getAttribute("aria-pressed")).toBe("true");
  expect(button("Next question")).toBeNull();
  expect(list.numColumns).toBe(3);
  await press("One question at a time");
  expect(container.textContent).toContain("2 of 310");
  expect(container.textContent).toContain("Clear answer");

  await press("Question grid");
  await press("Back to home");
  await dispatch([appIds.events.navigationPracticeResumed]);
  expect(container.textContent).toContain("2 of 310");
  await press("Question grid");
  await press("Back to home");
  await dispatch([appIds.events.navigationLearnOpened]);
  expect(container.textContent).toContain("1 of 310");
  await press("Question grid");
  await press("Back to home");
  await dispatch([appIds.events.navigationCategorySelected, "Politik"]);
  expect(container.textContent).toContain("1 of 150");
});

it("only restores an explicitly chosen grid on unfold and waits for the picker", async () => {
  const { dispatch, mount, container, button, press } = await setup();
  await dispatch([appIds.events.navigationPracticeResumed]);
  await mount(599);
  expect(button("Question grid")).toBeNull();
  await mount(600);
  expect(button("Next question")).not.toBeNull();
  await press("Question grid");
  expect(list.numColumns).toBe(2);
  await mount(437);
  expect(button("Question grid")).toBeNull();
  await press("Next question");
  await dispatch([appIds.events.navigationQuestionPickerShown, true]);
  await mount(838);
  expect(container.querySelector("dialog")).not.toBeNull();
  expect(container.querySelector("section")).toBeNull();
  await dispatch([appIds.events.navigationQuestionSelected, 20]);
  expect(container.querySelector("dialog")).toBeNull();
  expect(container.querySelector("section")).not.toBeNull();
  expect(list.data![0].globalIndex).toBe(21);
  await press("One question at a time");
  await mount(437);
  await mount(838);
  expect(container.textContent).toContain("21 of 310");
});

it("keeps the active layout if Android recreates the screen mid-session", async () => {
  const { dispatch, mount, button, press } = await setup();
  await dispatch([appIds.events.navigationLearnOpened]);
  await mount(838);
  await press("Next question");
  await press("Question grid");
  await mount(683, "new-density");
  expect(button("Question grid")?.getAttribute("aria-pressed")).toBe("true");
  await press("One question at a time");
  expect(button("Previous question")?.disabled).toBe(false);
  await dispatch([appIds.events.testSessionStarted]);
  await dispatch([appIds.events.navigationQuestionLayoutSelected, "grid"]);
  for (const width of [683, 437, 838]) {
    await mount(width);
    expect(button("Question grid")).toBeNull();
    expect(button("Finish exam and show result")).not.toBeNull();
    expect(button("Next question")).not.toBeNull();
  }
});

it("restores the last row, then makes earlier rows scrollable in the same list", async () => {
  const { dispatch, mount, container, press } = await setup();
  await dispatch([appIds.events.navigationCategorySelected, null]);
  await dispatch([appIds.events.navigationQuestionSelected, 309]);
  await mount();
  await press("Question grid");
  const before = container.querySelector("section");
  expect(list.initialScrollIndex).toBeUndefined();
  expect(list.data).toHaveLength(2);
  const last = list.data![1];
  act(() => list.onContentSizeChange!(768, 520));
  expect(container.querySelector("section")).toBe(before);
  expect(list.data).toHaveLength(310);
  expect(list.data![309]).toBe(last);
  expect(list.maintainVisibleContentPosition?.minIndexForVisible).toBe(0);
});

it("aligns the saved row as measurements arrive until the user touches the list", async () => {
  const { dispatch, mount, press } = await setup();
  await dispatch([appIds.events.navigationCategorySelected, null]);
  await dispatch([appIds.events.navigationQuestionSelected, 121]);
  await mount();
  await press("Question grid");
  act(() => list.onContentSizeChange!(768, 1600));
  const frame = vi.fn((_callback: FrameRequestCallback) => 1);
  vi.stubGlobal("requestAnimationFrame", frame);
  list.onContentSizeChange!(768, 80000);
  frame.mock.calls[0][0](0);
  expect(scrollToIndex).toHaveBeenCalledWith(
    expect.objectContaining({ index: 60, animated: false }),
  );
  list.onContentSizeChange!(768, 81000);
  list.onTouchStart!({} as GestureResponderEvent);
  frame.mock.calls[1][0](16);
  expect(scrollToIndex).toHaveBeenCalledTimes(1);
});

it("keeps the selected column and follows the scrolled question across width changes", async () => {
  const { dispatch, harness, mount, press, container } = await setup();
  await dispatch([appIds.events.navigationLearnOpened]);
  await dispatch([appIds.events.navigationQuestionSelected, 121]);
  await mount();
  await press("Question grid");
  expect(list.data![0].globalIndex).toBe(121);
  act(() => list.onContentSizeChange!(768, 1600));
  const showRow = (first: number) =>
    act(async () => {
      list.onViewableItemsChanged!({
        viewableItems: [first, first + 1].map((index) => ({
          index,
          item: list.data![index],
          key: String(index + 1),
          isViewable: true,
        })),
        changed: [],
      });
      await harness.flush();
    });
  await showRow(120);
  expect(harness.getState().practiceLearnGlobalIndex).toBe(122);
  await showRow(128);
  expect(harness.getState().practiceLearnGlobalIndex).toBe(129);
  expect(harness.getState().practiceGlobalIndex).toBeNull();
  await mount(1024);
  expect(list.numColumns).toBe(3);
  expect(list.data![0].globalIndex).toBe(127);
  expect(list.data![2].globalIndex).toBe(129);
  await press("One question at a time");
  expect(container.textContent).toContain("129 of 310");
});

it("keeps the current question on Continue and dismisses the exit prompt on timeout", async () => {
  const { dispatch, mount, container, harness, press } = await setup();
  await dispatch([appIds.events.testSessionStarted]);
  await mount(390);
  await press("Next question");
  await press("Back to home");
  expect(container.querySelector("dialog")?.textContent).toContain(
    "You’ll lose your answers for this attempt.",
  );
  await press("Continue");
  expect(container.querySelector("dialog")).toBeNull();
  expect(harness.getState().navigationCurrentQuestionIndex).toBe(1);
  await press("Back to home");
  await dispatch([appIds.events.testSessionFinished, "time-expired"]);
  expect(container.querySelector("dialog")).toBeNull();
  await dispatch([appIds.events.navigationExamExitDecided, true]);
  expect(harness.getState().navigationActiveScreen).toBe("questions");
  expect(container.textContent).toContain("Exam results");
});

it("starts a fresh exam at the top even if the previous cursor stayed at zero", async () => {
  const { dispatch, mount, container, button, press } = await setup();
  await dispatch([appIds.events.navigationPracticeResumed]);
  await mount();
  await press("Question grid");
  await press("Back to home");
  await dispatch([appIds.events.testSessionStarted]);
  expect(button("Question grid")).toBeNull();
  expect(button("Next question")).not.toBeNull();
  const previous = container.querySelector("article")!;
  previous.scrollTop = 215;
  await press("Back to home");
  await press("Leave exam");
  await dispatch([appIds.events.testSessionStarted]);
  expect(container.querySelector("article")!.scrollTop).toBe(0);
  await press("Finish exam and show result");
  expect(container.textContent).toContain("Exam results");
  expect(button("Next question")).toBeNull();
  expect(button("Question grid")).toBeNull();
});
