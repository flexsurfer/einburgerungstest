import { stateKeys } from "../../app/uklad/catalog.js";
import type {
  AppContracts,
  CategorySelection,
  NavigationScreen,
} from "../../app/uklad/contracts.js";

export function createNavigationState() {
  return {
    [stateKeys.navigationSelectedCategory]: null as CategorySelection,
    [stateKeys.navigationCurrentQuestionIndex]: 0,
    [stateKeys.navigationQuestionLayout]: "card",
    [stateKeys.navigationQuestionPickerVisible]: false,
    [stateKeys.navigationExamSetupVisible]: false,
    [stateKeys.navigationActiveScreen]: "home" as NavigationScreen,
    [stateKeys.navigationIsLearnMode]: false,
  } as const;
}

// Keep the layout through window changes, but start each visit on one card.
export function openQuestions(state: AppContracts["state"]) {
  state.navigationActiveScreen = "questions";
  state.navigationQuestionPickerVisible = false;
  state.navigationQuestionLayout = "card";
}
