import type { AppModule } from "../../app/uklad/register.js";
import { registerRatingEvents } from "./events.js";
import { registerRatingSubscriptions } from "./subscriptions.js";

export const registerRatingModule: AppModule = (registrar) => {
  registerRatingSubscriptions(registrar);
  registerRatingEvents(registrar);
};
