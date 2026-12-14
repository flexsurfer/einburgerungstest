// @vitest-environment jsdom
import { act, createElement, Fragment, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import type { ImageSize } from "react-native";
import { expect, it, onTestFinished, vi } from "vitest";
import { createUkladTestHarness } from "@ukladjs/core/testing";
import {
  appIds,
  createAppRuntime,
  registerSharedModules,
  UkladProvider,
} from "@ebtest/shared/uklad";
import { MobileImagesProvider } from "../src/assets";
import { ExamResultScreen } from "../src/components/ExamResultScreen.android";
import { ExamReviewModal } from "../src/components/ExamReviewModal";
import { registerMobilePlatform } from "../src/platform";
import { fixtureQuestions } from "./fixtures/questions";

type Children = { children: ReactNode };
type Button = Children & {
  accessibilityLabel?: string;
  disabled?: boolean;
  onPress: () => void;
};
type Dialog = Children & { visible?: boolean; onRequestClose: () => void };

// Metro picks the Android implementation. Render the same components with DOM controls in Vitest.
vi.mock(
  "../src/components/ExamReviewScreen",
  () => import("../src/components/ExamReviewScreen.android"),
);
vi.mock("react-native", async (importOriginal) => {
  const content = ({ children }: Children) => children;
  const button = ({
    accessibilityLabel,
    disabled,
    onPress,
    children,
  }: Button) =>
    createElement(
      "button",
      { "aria-label": accessibilityLabel, disabled, onClick: onPress },
      children,
    );
  return {
    ...(await importOriginal<typeof import("react-native")>()),
    View: content,
    Text: content,
    Image: Object.assign(
      ({
        style,
        accessibilityLabel,
      }: {
        style: object[];
        accessibilityLabel: string;
      }) =>
        createElement("img", {
          alt: accessibilityLabel,
          style: Object.assign({}, ...style),
        }),
      { resolveAssetSource: (source: ImageSize) => source },
    ),
    ScrollView: content,
    Animated: { View: content },
    PanResponder: { create: () => ({ panHandlers: {} }) },
    useAnimatedValue: () => 0,
    AccessibilityInfo: { announceForAccessibility: vi.fn() },
    StyleSheet: { create: (s: unknown) => s },
    useWindowDimensions: () => ({ width: 360, height: 672, fontScale: 1 }),
    Pressable: button,
    TouchableOpacity: button,
    Modal: ({ visible = true, onRequestClose, children }: Dialog) =>
      visible
        ? createElement(
            "section",
            {
              onKeyDown: (event) => {
                event.stopPropagation();
                onRequestClose();
              },
            },
            children,
          )
        : null,
  };
});
vi.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ left: 0, right: 0 }),
  SafeAreaProvider: ({ children }: Children) => children,
  SafeAreaView: ({ children }: Children) => children,
}));
vi.mock("react-native-svg", () => ({
  default: () => null,
  Path: () => null,
  Circle: () => null,
}));

function setup(
  correct: number,
  incorrect: number,
  expired = false,
  image?: ImageSize,
) {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const initialQuestions = image
    ? fixtureQuestions.map((q) => ({ ...q, img: { url: "illustration" } }))
    : fixtureQuestions;
  const runtime = createAppRuntime({ initialQuestions });
  registerSharedModules(runtime);
  registerMobilePlatform(runtime, {
    questions: initialQuestions,
    applySystemBarTheme: vi.fn(),
  });
  const harness = createUkladTestHarness(runtime);
  harness.dispatchSync([appIds.events.preferencesLandSelected, "Berlin"]);
  harness.dispatchSync([appIds.events.testSessionStarted]);
  const questions = harness.getState().testSessionQuestions;
  questions
    .slice(0, correct + incorrect)
    .forEach((q, index) =>
      harness.dispatchSync([
        appIds.events.testSessionAnswerSelected,
        q.globalIndex,
        index < correct ? q.correct : (q.correct + 1) % 4,
      ]),
    );
  harness.dispatchSync([
    appIds.events.testSessionFinished,
    expired ? "time-expired" : "finished",
  ]);
  const container = document.createElement("div");
  const root = createRoot(container);
  onTestFinished(() => {
    act(() => root.unmount());
    runtime.dispose();
    vi.unstubAllGlobals();
  });
  act(() =>
    root.render(
      createElement(UkladProvider, {
        runtime,
        children: createElement(MobileImagesProvider, {
          images: { home: 1, illustration: { uri: "fixture", ...image } },
          children: createElement(
            Fragment,
            null,
            createElement(ExamResultScreen),
            createElement(ExamReviewModal),
          ),
        }),
      }),
    ),
  );
  const activeDialog = () =>
    Array.from(container.querySelectorAll("section")).at(-1);
  const target = (label: string) =>
    Array.from((activeDialog() ?? container).querySelectorAll("button")).find(
      (el) => (el.getAttribute("aria-label") ?? el.textContent) === label,
    );
  const press = (label: string) =>
    act(async () => {
      expect(target(label), label).toBeDefined();
      target(label)!.click();
      await harness.flush();
    });
  const back = () =>
    act(async () => {
      activeDialog()!.dispatchEvent(
        new KeyboardEvent("keydown", { bubbles: true }),
      );
      await harness.flush();
    });
  const review = () => container.querySelector("section")?.textContent;
  return { container, target, press, back, review, questions, harness };
}

it.each([
  { width: 582, height: 351 },
  { width: 606, height: 1084 },
])(
  "fits a $width × $height illustration to the review card without cropping",
  async (image) => {
    const { container, press } = setup(0, 1, false, image);
    await press("Review 1 mistake");
    const illustration =
      container.querySelector<HTMLImageElement>("section img")!;
    // 360 dp viewport, 13 dp outer gutters, 1 dp borders and 18 dp inner padding.
    expect(illustration.style.width).toBe("296px");
    expect(parseFloat(illustration.style.height)).toBeCloseTo(
      (296 * image.height) / image.width,
    );
    expect(illustration.style.maxHeight).toBe("");
    expect(illustration.alt).toBe("Illustration for question 1");
  },
);

it("starts at the first mistake, keeps the two relevant choices and moves on to unanswered questions", async () => {
  const { container, questions, press, review, back } = setup(25, 2);
  expect(container.textContent).toContain("8 above the pass mark");
  await press("Review 2 mistakes");
  const first = questions[25];
  const text = review()!;
  expect(text).toContain(first.question);
  expect(text.indexOf("Your answer")).toBeLessThan(
    text.indexOf("Correct answer"),
  );
  expect(text).toContain(first.answers[first.correct]);
  expect(text).toContain(first.answers[(first.correct + 1) % 4]);
  expect(text).not.toContain(first.answers[(first.correct + 2) % 4]);
  expect(text).toContain(first.explanation);
  await press("Other options");
  for (const answer of first.answers) expect(review()).toContain(answer);
  await press("Next question");
  expect(review()).toContain(questions[26].question);
  expect(review()).not.toContain("Hide other options");
  await back();
  expect(review()).toBeUndefined();
  await press("Review 2 mistakes");
  expect(review()).toContain(questions[26].question);
  await press("Unanswered");
  expect(review()).toContain(questions[27].question);
  expect(review()).toContain("You didn’t answer this question.");
});

it("cancels a filter preview on Android Back and jumps to a number across filters", async () => {
  const { press, back, questions, review, harness } = setup(16, 17);
  await press("Review 17 mistakes");
  await press("Mistakes, Filter exam answers");
  await press("All questions, 33");
  await back();
  expect(review()).toContain(questions[16].question);
  await press("Mistakes, Filter exam answers");
  await press("Correct, 16");
  await press("Question 5, Correct");
  expect(review()).toContain(questions[4].question);
  expect(harness.getState().testSessionReviewFilter).toBe("correct");
  await press("Bookmark question");
  expect(harness.getState().practiceFavorites).toContain(
    questions[4].globalIndex,
  );
  await press("Back to result");
  expect(review()).toBeUndefined();
});

it("disables empty categories and supports the passing boundary", async () => {
  const { container, press, target, review } = setup(17, 16);
  expect(container.textContent).toContain("Pass mark reached");
  expect(target("Unanswered, 0")?.disabled).toBe(true);
  await press("Unanswered, 0");
  expect(review()).toBeUndefined();
  await press("All questions, 33");
  await press("All questions, Filter exam answers");
  expect(target("Unanswered, 0")?.disabled).toBe(true);
  await press("Mistakes, 16");
  await press("View questions");
  expect(review()).toContain("Question 18");
});

it("prioritizes skipped questions on timeout without reporting mistakes", async () => {
  const { container, press, review } = setup(16, 0, true);
  expect(container.textContent).toContain("Time’s up");
  expect(container.textContent).toContain("1 point short");
  expect(container.textContent).not.toContain("Saved to Mistakes");
  await press("Review unanswered (17)");
  expect(review()).toContain("Question 17");
});

it("offers a new exam on a perfect score without empty links", async () => {
  const { container, target, press, harness } = setup(33, 0);
  expect(container.textContent).toContain("Perfect score");
  expect(target("Unanswered, 0")).toBeUndefined();
  expect(target("All questions, 33")).toBeDefined();
  await press("New exam");
  expect(harness.getState().testSessionStatus).toBe("in-progress");
});
