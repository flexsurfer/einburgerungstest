import { Image, StyleSheet, type ImageSourcePropType } from "react-native";
import { useMobileImages } from "../assets";

type Illustration = {
  source: ImageSourcePropType;
  aspectRatio: number;
};

export function useQuestionImage(url?: string): Illustration | null {
  const images = useMobileImages();
  const source = url && images[url];
  if (!source) return null;
  const size = Image.resolveAssetSource(source);
  if (!size?.width || !size.height) return null;
  return { source, aspectRatio: size.width / size.height };
}

export function QuestionImage({
  image,
  width,
  accessible = true,
  accessibilityLabel,
}: {
  image: Illustration;
  width: number;
  accessible?: boolean;
  accessibilityLabel: string;
}) {
  if (width <= 0) return null;
  // Override both intrinsic asset dimensions so the card determines the size.
  return (
    <Image
      source={image.source}
      accessible={accessible}
      accessibilityLabel={accessibilityLabel}
      resizeMethod="resize"
      resizeMode="contain"
      style={[styles.image, { width, height: width / image.aspectRatio }]}
    />
  );
}

const styles = StyleSheet.create({
  // The catalogue includes transparent images with black lettering.
  image: { backgroundColor: "#FFFFFF", borderRadius: 8 },
});
