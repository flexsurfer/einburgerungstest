import { appIds, stateKeys } from "../../app/uklad/catalog.js";
import type { AppModule } from "../../app/uklad/register.js";

export const registerRatingSubscriptions: AppModule = (registrar) => {
  registrar.regRootSub(
    appIds.subscriptions.ratingPromptVisible,
    stateKeys.ratingPromptVisible,
  );
  registrar.regRootSub(
    appIds.subscriptions.ratingStoreOpening,
    stateKeys.ratingStoreOpening,
  );
};
