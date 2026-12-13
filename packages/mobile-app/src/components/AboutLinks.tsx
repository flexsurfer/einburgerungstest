import { useState } from "react";
import {
  Linking,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useI18n } from "../i18n";
import { useColors } from "../theme";
import { ChevronRight } from "./Icons";

const ABOUT_LINKS = [
  ["privacyPolicy", "https://www.ebtest.org/privacy-policy.html"],
  [
    "bamfCatalogue",
    "https://www.bamf.de/SharedDocs/Anlagen/DE/Integration/Einbuergerung/gesamtfragenkatalog-lebenindeutschland.pdf?__blob=publicationFile",
  ],
] as const;

export function AboutLinks() {
  const { t, isRtl } = useI18n("AboutLinks");
  const colors = useColors();
  const [failedLink, setFailedLink] = useState<string | null>(null);

  return (
    <>
      <View
        style={[
          styles.card,
          {
            backgroundColor: colors.surfaceColor,
            borderColor: colors.borderColor,
            shadowColor: colors.shadowColor,
          },
        ]}
      >
        {ABOUT_LINKS.map(([label, url], index) => (
          <TouchableOpacity
            key={label}
            accessibilityRole="link"
            onPress={() => {
              setFailedLink(null);
              void Linking.openURL(url).catch(() => setFailedLink(url));
            }}
            style={[
              styles.link,
              { backgroundColor: colors.surfaceColor },
              index > 0 && {
                borderTopWidth: 1,
                borderTopColor: colors.borderColor,
              },
            ]}
          >
            <Text style={[styles.label, { color: colors.textColor }]}>
              {t(label)}
            </Text>
            <ChevronRight
              color={colors.textMutedColor}
              size={20}
              isRtl={isRtl}
            />
          </TouchableOpacity>
        ))}
      </View>
      {failedLink && (
        <View accessibilityLiveRegion="polite">
          <Text style={[styles.message, { color: colors.textMutedColor }]}>
            {t("linkUnavailable")}
          </Text>
          <Text
            selectable
            style={[styles.message, { color: colors.textMutedColor }]}
          >
            {failedLink}
          </Text>
        </View>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  card: {
    overflow: "hidden",
    borderRadius: 18,
    borderWidth: 1,
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.13,
    shadowRadius: 12,
    elevation: 2,
  },
  link: {
    minHeight: 72,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 14,
    paddingVertical: 11,
  },
  label: {
    flex: 1,
    minWidth: 0,
    paddingRight: 10,
    fontSize: 15,
    lineHeight: 20,
    fontWeight: "700",
  },
  message: {
    fontSize: 12,
    lineHeight: 18,
    paddingHorizontal: 5,
    marginTop: 10,
  },
});
