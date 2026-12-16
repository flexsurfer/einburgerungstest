import { afterEach, describe, expect, it, vi } from "vitest";
import { BackHandler, Platform } from "react-native";
import { createUkladTestHarness } from "@ukladjs/core/testing";
import {
  appIds,
  createAppRuntime,
  registerSharedModules,
  type AppRuntime,
} from "@ebtest/shared/uklad";
import { watchMobileBack } from "../src/hardware-back";
import { registerMobilePlatform } from "../src/platform";
import { fixtureQuestions } from "./fixtures/questions";

const runtimes: AppRuntime[] = [];

afterEach(() => {
  while (runtimes.length) runtimes.pop()?.dispose();
  vi.restoreAllMocks();
});

type AppEvent = Parameters<AppRuntime["dispatch"]>[0];
const screens: Array<[string, AppEvent[]]> = [
  ["settings", [[appIds.events.navigationSettingsOpened]]],
  ["practice", [[appIds.events.navigationCategorySelected, null]]],
  ["learning", [[appIds.events.navigationLearnOpened]]],
  ["category", [[appIds.events.navigationCategorySelected, "Politik"]]],
  ["favorites", [[appIds.events.navigationCategorySelected, "favorites"]]],
  ["mistakes", [[appIds.events.navigationCategorySelected, "wrong"]]],
  [
    "exam results",
    [
      [appIds.events.testSessionStarted],
      [appIds.events.testSessionFinished, "finished"],
    ],
  ],
];

function setup() {
  const runtime = createAppRuntime({ initialQuestions: fixtureQuestions });
  runtimes.push(runtime);
  registerSharedModules(runtime);
  registerMobilePlatform(runtime, {
    questions: fixtureQuestions,
    applySystemBarTheme: vi.fn(),
  });
  const harness = createUkladTestHarness(runtime);
  harness.dispatchSync([appIds.events.preferencesLandSelected, "Bayern"]);
  const remove = vi.fn();
  const addListener = vi
    .spyOn(BackHandler, "addEventListener")
    .mockReturnValue({ remove });
  const stop = watchMobileBack(runtime, true);
  expect(addListener.mock.calls[0][0]).toBe("hardwareBackPress");
  const back = async () => {
    expect(
      addListener.mock.calls[0][1]({ type: "hardwareBackPress", timeStamp: 0 }),
    ).toBe(true);
    await harness.flush();
  };
  return { runtime, harness, back, stop, remove };
}

describe("Android hardware Back", () => {
  it.each(screens)(
    "returns from %s to Home and consumes Back",
    async (_, events) => {
      const { runtime, harness, back, stop, remove } = setup();
      runtime.dispatch([appIds.events.navigationCategorySelected, null]);
      runtime.dispatch([appIds.events.navigationQuestionSelected, 12]);
      runtime.dispatch([appIds.events.practiceQuestionAnswered, 13, 0]);
      for (const event of events) runtime.dispatch(event);
      await harness.flush();

      const before = harness.getState();
      expect(before.navigationActiveScreen).not.toBe("home");
      await back();

      const after = harness.getState();
      expect(after.navigationActiveScreen).toBe("home");
      expect(after.navigationIsLearnMode).toBe(false);
      expect(after.uiShowAnswers).toBe(false);
      expect(after.navigationQuestionPickerVisible).toBe(false);
      expect(after.practiceGlobalIndex).toBe(before.practiceGlobalIndex);
      expect(after.practiceUserAnswers).toEqual(before.practiceUserAnswers);
      expect(after.testSessionAnswers).toEqual(before.testSessionAnswers);
      expect(after.testSessionStatus).toBe(before.testSessionStatus);
      expect(after.testSessionExitPromptVisible).toBe(false);

      stop?.();
      expect(remove).toHaveBeenCalledOnce();
    },
  );

  it("keeps the attempt and deadline until the user confirms leaving", async () => {
    const { harness, back } = setup();
    harness.dispatchSync([appIds.events.testSessionStarted]);
    const { testSessionQuestions, testSessionEndsAt } = harness.getState();
    const question = testSessionQuestions[0];
    const wrong = (question.correct + 1) % 4;
    harness.dispatchSync([
      appIds.events.testSessionAnswerSelected,
      question.globalIndex,
      wrong,
    ]);
    harness.dispatchSync([appIds.events.navigationNext]);
    const before = harness.getState();
    await back();
    expect(harness.getState()).toEqual({
      ...before,
      testSessionExitPromptVisible: true,
    });
    harness.dispatchSync([appIds.events.navigationExamExitDecided, false]);
    expect(harness.getState()).toEqual(before);
    await back();
    harness.dispatchSync([appIds.events.navigationExamExitDecided, true]);
    expect(harness.getState()).toMatchObject({
      navigationActiveScreen: "home",
      testSessionExitPromptVisible: false,
      testSessionStatus: "idle",
      testSessionEndsAt: null,
      testSessionAnswers: {},
      practiceMistakes: {},
    });
    harness.dispatchSync([
      appIds.events.testSessionFinished,
      "time-expired",
      testSessionEndsAt!,
    ]);
    expect(harness.getState().testSessionStatus).toBe("idle");
  });

  it("grades an expired attempt even if confirmation beats the timer callback", async () => {
    const { harness, back } = setup();
    harness.dispatchSync([appIds.events.testSessionStarted]);
    await back();
    vi.spyOn(Date, "now").mockReturnValue(
      harness.getState().testSessionEndsAt!,
    );
    harness.dispatchSync([appIds.events.navigationExamExitDecided, true]);
    await harness.flush();
    expect(harness.getState()).toMatchObject({
      navigationActiveScreen: "questions",
      testSessionStatus: "completed",
      testSessionFinishReason: "time-expired",
      testSessionExitPromptVisible: false,
    });
  });

  it("leaves Android's default Back behavior when navigation is unavailable", () => {
    const addListener = vi.spyOn(BackHandler, "addEventListener");
    const dispatch = vi.fn();
    expect(watchMobileBack({ dispatch }, false)).toBeUndefined();
    expect(addListener).not.toHaveBeenCalled();
    expect(dispatch).not.toHaveBeenCalled();
  });

  it("does not register Android Back handling on iOS", () => {
    vi.spyOn(Platform, "OS", "get").mockReturnValue("ios");
    const addListener = vi.spyOn(BackHandler, "addEventListener");
    expect(watchMobileBack({ dispatch: vi.fn() }, true)).toBeUndefined();
    expect(addListener).not.toHaveBeenCalled();
  });
});
