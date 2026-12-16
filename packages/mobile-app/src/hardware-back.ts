import { BackHandler, Platform } from "react-native";
import { appIds, type AppRuntime } from "@ebtest/shared/uklad";

/** Android Back requests Home. The root and native dialogs handle Back themselves. */
export function watchMobileBack(
  runtime: Pick<AppRuntime, "dispatch">,
  canGoBack: boolean,
): (() => void) | undefined {
  if (Platform.OS !== "android" || !canGoBack) return;

  // Native Modals receive onRequestClose instead of hardwareBackPress, so an
  // open modal closes first and the underlying screen stays in place.
  const subscription = BackHandler.addEventListener("hardwareBackPress", () => {
    runtime.dispatch([appIds.events.navigationHomeRequested]);
    return true;
  });

  return () => subscription.remove();
}
