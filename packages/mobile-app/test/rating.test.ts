import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Alert, Linking } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { createUkladTestHarness } from "@ukladjs/core/testing";
import {
  APP_PERSISTENCE_PREFIX,
  APP_PERSISTENCE_VERSION,
  EINBUERGERUNGSTEST_RULES,
  appIds,
  stateKeys,
  type AppContracts,
} from "@ebtest/shared/uklad";
import { bootstrapMobileApp, type MobileApp } from "../src/bootstrap";
import { fixtureQuestions } from "./fixtures/questions";

const storage = new Map<string, string>();
let app: MobileApp | undefined;
const { events, subscriptions } = appIds;
const passingScore = EINBUERGERUNGSTEST_RULES.passingCorrectAnswerCount;

function seed<K extends keyof AppContracts["state"]>(
  key: K,
  data: AppContracts["state"][K],
) {
  storage.set(
    `${APP_PERSISTENCE_PREFIX}/${key}`,
    JSON.stringify({ v: APP_PERSISTENCE_VERSION, data }),
  );
}

beforeEach(() => {
  storage.clear();
  vi.mocked(AsyncStorage.getItem).mockImplementation(
    async (key) => storage.get(key) ?? null,
  );
  vi.mocked(AsyncStorage.setItem).mockImplementation(async (key, value) => {
    storage.set(key, value);
  });
});

afterEach(async () => {
  await app?.dispose();
  app = undefined;
  vi.restoreAllMocks();
});

async function launch() {
  await app?.dispose();
  app = bootstrapMobileApp({
    platform: { questions: fixtureQuestions, applySystemBarTheme: vi.fn() },
  });
  const harness = createUkladTestHarness(app.runtime);
  expect((await app.hydration).ok).toBe(true);
  await harness.flush();
  const visible = () =>
    harness.getSubscriptionValue([subscriptions.ratingPromptVisible]);
  function showHome() {
    harness.dispatchSync([events.ratingHomeShown]);
    return visible();
  }
  function startExam(correct: number) {
    harness.dispatchSync([events.testSessionStarted]);
    const questions = harness.getState().testSessionQuestions;
    for (const q of questions.slice(0, correct)) {
      harness.dispatchSync([
        events.testSessionAnswerSelected,
        q.globalIndex,
        q.correct,
      ]);
    }
  }
  const waitForStore = () =>
    vi.waitFor(() => {
      expect(
        harness.getSubscriptionValue([subscriptions.ratingStoreOpening]),
      ).toBe(false);
    });
  return { ...harness, visible, showHome, startExam, waitForStore };
}

describe("Android rating request", () => {
  it("recognizes legacy progress on the first home screen after onboarding", async () => {
    storage.set("userAnswers", JSON.stringify({ 7: 0 }));
    const home = await launch();
    expect(home.showHome()).toBe(false);
    home.dispatchSync([events.preferencesLandSelected, "Berlin"]);
    expect(home.showHome()).toBe(true);
    expect(home.getState().practiceUserAnswers).toEqual({ 7: 0 });
  });

  it.each([
    [stateKeys.practiceFavorites, [2]],
    [stateKeys.practiceLearnGlobalIndex, 8],
    [stateKeys.practiceMistakes, { 8: [1] }],
    [stateKeys.practiceUserAnswers, { 8: 1 }],
  ] satisfies [keyof AppContracts["state"], unknown][])(
    "shows after an upgrade with saved %s",
    async (key, value) => {
      seed(stateKeys.preferencesSelectedLand, "Berlin");
      seed(key, value);
      const home = await launch();
      expect(home.showHome()).toBe(true);
    },
  );

  it("waits for 50 distinct answers on a new install, including across launches", async () => {
    let home = await launch();
    home.dispatchSync([events.preferencesLandSelected, "Bayern"]);
    expect(home.showHome()).toBe(false);
    home.dispatchSync([events.navigationPracticeResumed]);
    for (let i = 1; i < 50; i++)
      home.dispatchSync([events.practiceQuestionAnswered, i, 0]);
    home.dispatchSync([events.practiceQuestionAnswered, 49, 1]);
    home = await launch();
    expect(home.showHome()).toBe(false);
    home.dispatchSync([events.navigationPracticeResumed]);
    home.dispatchSync([events.practiceQuestionAnswered, 50, 0]);
    expect(home.showHome()).toBe(false);
    home.dispatchSync([events.navigationHomeOpened]);
    expect(home.showHome()).toBe(true);
  });

  it("does not prompt after abandoned or failed exams, even after Settings or a restart", async () => {
    seed(stateKeys.preferencesSelectedLand, "Bayern");
    let home = await launch();
    expect(home.showHome()).toBe(false);
    home.startExam(passingScore);
    home.dispatchSync([events.navigationHomeOpened]);
    home.startExam(passingScore - 1);
    home.dispatchSync([events.testSessionFinished, "finished"]);
    home.startExam(0);
    home.dispatchSync([events.testSessionFinished, "time-expired"]);
    home.dispatchSync([events.navigationHomeOpened]);
    expect(home.showHome()).toBe(false);
    home.dispatchSync([events.navigationSettingsOpened]);
    home.dispatchSync([events.navigationHomeOpened]);
    expect(home.showHome()).toBe(false);
    home = await launch();
    expect(home.getState().testSessionPassedCount).toBe(0);
    expect(home.showHome()).toBe(false);
  });

  it("counts each pass once across launches and prompts after two nonconsecutive passes", async () => {
    seed(stateKeys.preferencesSelectedLand, "Bayern");
    let home = await launch();
    expect(home.showHome()).toBe(false);
    home.startExam(passingScore);
    home.dispatchSync([events.testSessionFinished, "finished"]);
    home.dispatchSync([events.testSessionFinished, "finished"]);
    home.dispatchSync([events.navigationHomeOpened]);
    expect(home.showHome()).toBe(false);
    home = await launch();
    expect(home.getState().testSessionPassedCount).toBe(1);
    home.startExam(passingScore - 1);
    home.dispatchSync([events.testSessionFinished, "finished"]);
    expect(home.getState().testSessionPassedCount).toBe(1);
    home.startExam(passingScore);
    home.dispatchSync([events.testSessionFinished, "time-expired"]);
    expect(home.getState().testSessionPassedCount).toBe(2);
    expect(home.showHome()).toBe(false);
    home.dispatchSync([events.navigationHomeOpened]);
    expect(home.showHome()).toBe(true);
  });

  it("resets saved passes when progress is cleared", async () => {
    seed(stateKeys.preferencesSelectedLand, "Bayern");
    seed(stateKeys.testSessionPassedCount, 1);
    seed(stateKeys.ratingHistory, "waiting");
    const home = await launch();
    expect(home.getState().testSessionPassedCount).toBe(1);
    home.dispatchSync([events.practiceAnswersCleared]);
    expect((await launch()).getState().testSessionPassedCount).toBe(0);
  });

  it("defers a due reminder when returning from a failed exam", async () => {
    const start = Date.now();
    const now = vi.spyOn(Date, "now").mockReturnValue(start);
    const remindAt = start + 60_000;
    seed(stateKeys.preferencesSelectedLand, "Bayern");
    seed(stateKeys.ratingHistory, { remindAt });
    const home = await launch();
    expect(home.showHome()).toBe(false);
    home.startExam(passingScore - 1);
    now.mockReturnValue(remindAt);
    home.dispatchSync([events.testSessionFinished, "finished"]);
    home.dispatchSync([events.navigationHomeOpened]);
    expect(home.showHome()).toBe(false);
    expect((await launch()).showHome()).toBe(true);
  });

  it("allows one reminder after 14 days even if the second sheet is left open", async () => {
    const start = Date.now();
    const now = vi.spyOn(Date, "now").mockReturnValue(start);
    seed(stateKeys.preferencesSelectedLand, "Berlin");
    seed(stateKeys.practiceFavorites, [1]);
    const home = await launch();
    expect(home.showHome()).toBe(true);
    expect(home.showHome()).toBe(true);
    home.dispatchSync([events.ratingPromptDismissed]);
    expect(home.showHome()).toBe(false);
    const fortnight = 14 * 24 * 60 * 60 * 1000;
    now.mockReturnValue(start + fortnight - 1);
    const restarted = await launch();
    expect(restarted.showHome()).toBe(false);
    now.mockReturnValue(start + fortnight);
    expect(restarted.showHome()).toBe(true);
    now.mockReturnValue(start + 3 * fortnight);
    expect((await launch()).showHome()).toBe(false);
  });

  it("suppresses future prompts after opening the store from Settings", async () => {
    const open = vi.spyOn(Linking, "openURL").mockResolvedValue(undefined);
    seed(stateKeys.preferencesSelectedLand, "Berlin");
    const home = await launch();
    home.showHome();
    home.dispatchSync([events.navigationSettingsOpened]);
    home.dispatchSync([events.ratingStoreRequested]);
    home.dispatchSync([events.ratingStoreRequested]);
    await home.waitForStore();
    expect(open).toHaveBeenCalledExactlyOnceWith(
      "market://details?id=org.ebtest",
    );
    expect(home.getState().ratingHistory).toBe("done");
    home.dispatchSync([events.practiceAnswersCleared]);
    expect((await launch()).getState().ratingHistory).toBe("done");
  });

  it("keeps a failed link retryable and closes the sheet on a successful web fallback", async () => {
    seed(stateKeys.preferencesSelectedLand, "Berlin");
    seed(stateKeys.practiceLearnGlobalIndex, 3);
    const open = vi
      .spyOn(Linking, "openURL")
      .mockRejectedValue(new Error("not available"));
    const alert = vi.spyOn(Alert, "alert");
    const home = await launch();
    expect(home.showHome()).toBe(true);
    home.dispatchSync([events.ratingStoreRequested]);
    await home.waitForStore();
    expect(alert).toHaveBeenCalledOnce();
    expect(home.visible()).toBe(true);
    open
      .mockRejectedValueOnce(new Error("no market"))
      .mockResolvedValueOnce(undefined);
    home.dispatchSync([events.ratingStoreRequested]);
    await home.waitForStore();
    expect(open).toHaveBeenLastCalledWith(
      "https://play.google.com/store/apps/details?id=org.ebtest",
    );
    expect(home.visible()).toBe(false);
    expect((await launch()).getState().ratingHistory).toBe("done");
  });
});
