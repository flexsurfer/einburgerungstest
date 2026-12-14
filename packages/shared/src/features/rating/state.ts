import { stateKeys } from "../../app/uklad/catalog.js";

export function createRatingState() {
  return {
    [stateKeys.ratingHistory]: null,
    [stateKeys.ratingPromptVisible]: false,
    [stateKeys.ratingStoreOpening]: false,
  } as const;
}
