import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  Animated,
  BackHandler,
  Easing,
  PanResponder,
  type PanResponderGestureState,
  Platform,
  useAnimatedValue,
} from "react-native";
import { appIds, useRuntime, useSubscription } from "@ebtest/shared/uklad";
import { schedulePreparation } from "./usePreparedScreens";

type PickerContent = "empty" | "preview" | "open";

export function useQuestionPickerMotion(visible: boolean, height: number) {
  const runtime = useRuntime();
  const questionsActive =
    useSubscription(
      [appIds.subscriptions.navigationActiveScreen],
      "QuestionPicker",
    ) === "questions";
  // One normalized value keeps the sheet and dimming in sync across resizes.
  const closed = useAnimatedValue(1);
  const transition = useRef<Animated.CompositeAnimation | null>(null);
  const closing = useRef(false);
  const [content, setContent] = useState<PickerContent>("empty");
  const dragStart = useRef(0);
  const scrollOffsetRef = useRef(0);

  // Prepare just the first viewport during idle time. An early press can
  // still start the native slide before the preview has been mounted.
  useEffect(() => {
    if (Platform.OS !== "android" || content !== "empty") return;
    return schedulePreparation(() => {
      if (!closing.current) setContent("preview");
    });
  }, [content, visible]);

  // Ignore completions from a previous opening, an interrupted drag or a
  // screen that has already gone away.
  const play = useCallback(
    (animation: Animated.CompositeAnimation, done: () => void) => {
      transition.current = animation;
      animation.start(({ finished }) => {
        if (finished && transition.current === animation) done();
      });
    },
    [],
  );

  const startOpening = useCallback(() => {
    if (Platform.OS === "ios" || transition.current) return;
    play(
      Animated.timing(closed, {
        toValue: 0,
        duration: 300,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }),
      () => setContent("open"),
    );
  }, [closed, play]);

  useLayoutEffect(() => {
    if (Platform.OS === "ios") return;
    const reset = () => {
      transition.current = null;
      closing.current = false;
      scrollOffsetRef.current = 0;
      closed.stopAnimation();
      closed.setValue(1);
      setContent("empty");
    };

    // The press can start the slide before React sees the picker as visible.
    // Leaving in the same batch skips the visible effect and its cleanup.
    if (!questionsActive) {
      if (transition.current) reset();
      return;
    }
    if (!visible) return;
    startOpening();
    return reset;
  }, [closed, questionsActive, startOpening, visible]);

  const dismiss = useCallback(
    (index?: number) => {
      if (closing.current) return;
      closing.current = true;
      if (Platform.OS === "ios") {
        runtime.dispatch(
          index === undefined
            ? [appIds.events.navigationQuestionPickerShown, false]
            : [appIds.events.navigationQuestionSelected, index],
        );
        return;
      }
      // Start the native slide before asking React to render the next card.
      play(
        Animated.timing(closed, {
          toValue: 1,
          duration: 190,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        () =>
          runtime.dispatch([
            appIds.events.navigationQuestionPickerShown,
            false,
          ]),
      );
      if (index !== undefined) {
        runtime.dispatch([
          appIds.events.navigationQuestionSelected,
          index,
          { keepPickerOpen: true },
        ]);
      }
    },
    [closed, play, runtime],
  );
  const onClose = useCallback(() => dismiss(), [dismiss]);

  // The Android overlay shares the Activity with the question screen.
  useLayoutEffect(() => {
    if (!visible || Platform.OS !== "android") return;
    const back = BackHandler.addEventListener("hardwareBackPress", () => {
      onClose();
      return true;
    });
    return () => back.remove();
  }, [visible, onClose]);

  const drag = useMemo(() => {
    const reset = () => {
      if (closing.current) return;
      play(
        Animated.spring(closed, {
          toValue: 0,
          speed: 24,
          bounciness: 0,
          useNativeDriver: true,
        }),
        () => setContent("open"),
      );
    };
    const position = (gesture: PanResponderGestureState) =>
      Math.max(0, dragStart.current + gesture.dy / height);
    const handlers = {
      onPanResponderGrant: () => {
        transition.current = null;
        closed.stopAnimation((value) => {
          dragStart.current = value;
        });
      },
      onPanResponderMove: (
        _event: unknown,
        gesture: PanResponderGestureState,
      ) => {
        if (!closing.current) closed.setValue(position(gesture));
      },
      onPanResponderRelease: (
        _event: unknown,
        gesture: PanResponderGestureState,
      ) => {
        if (position(gesture) * height > 96 || gesture.vy > 0.8) onClose();
        else reset();
      },
      onPanResponderTerminationRequest: () => false,
      onPanResponderTerminate: reset,
    };
    const canDrag = (_event: unknown, gesture: PanResponderGestureState) =>
      !closing.current &&
      gesture.dy > 5 &&
      Math.abs(gesture.dy) > Math.abs(gesture.dx);
    const atTop = (_event: unknown, gesture: PanResponderGestureState) =>
      scrollOffsetRef.current <= 0 && canDrag(_event, gesture);

    return {
      // eslint-disable-next-line react-hooks/refs -- callbacks read refs only during gestures.
      handle: PanResponder.create({
        onMoveShouldSetPanResponder: canDrag,
        onMoveShouldSetPanResponderCapture: canDrag,
        ...handlers,
      }),
      // eslint-disable-next-line react-hooks/refs -- callbacks read refs only during gestures.
      list: PanResponder.create({
        onMoveShouldSetPanResponder: atTop,
        onMoveShouldSetPanResponderCapture: atTop,
        ...handlers,
      }),
    };
  }, [closed, height, onClose, play]);

  const animation = useMemo(
    () => ({
      translateY: closed.interpolate({
        inputRange: [0, 1],
        outputRange: [0, height],
      }),
      opacity: closed.interpolate({
        inputRange: [0, 1],
        outputRange: [1, 0],
        extrapolate: "clamp",
      }),
    }),
    [closed, height],
  );

  const open = visible && (Platform.OS === "ios" || content === "open");
  return {
    animation,
    startOpening,
    showContent: content === "preview" || open,
    open,
    closing,
    drag,
    scrollOffsetRef,
    onClose,
    onSelect: dismiss,
  };
}
