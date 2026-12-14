import { startTransition, useEffect, useState } from "react";
import type { NavigationScreen } from "@ebtest/shared/uklad";

// Leave a frame for the current screen before asking for idle time.
export function schedulePreparation(prepare: () => void) {
  let idle: number | undefined;
  const frame = requestAnimationFrame(() => {
    idle = requestIdleCallback(() => startTransition(prepare));
  });
  return () => {
    cancelAnimationFrame(frame);
    if (idle !== undefined) cancelIdleCallback(idle);
  };
}

export function usePreparedScreens(
  active: NavigationScreen,
  homeReady: boolean,
) {
  const [prepared, setPrepared] = useState({
    questions: false,
    settings: false,
  });

  // An early tap skips the queue. Keep that screen mounted on the way back.
  if (active !== "home" && !prepared[active]) {
    setPrepared({ ...prepared, [active]: true });
  }

  // Commit one screen at a time, prioritizing the main study flow.
  useEffect(() => {
    if (!homeReady || active !== "home") return;
    if (prepared.questions && prepared.settings) return;
    const next = prepared.questions ? "settings" : "questions";
    return schedulePreparation(() => {
      setPrepared((current) => ({ ...current, [next]: true }));
    });
  }, [active, homeReady, prepared]);

  return prepared;
}
