import { useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { TABLET_BREAKPOINT } from "../layout";

export const useIsTablet = (breakpoint = TABLET_BREAKPOINT) => {
  const { width } = useWindowDimensions();
  const { left, right } = useSafeAreaInsets();
  return width - left - right >= breakpoint;
};
