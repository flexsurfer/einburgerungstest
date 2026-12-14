import { describe, expect, it, vi } from "vitest";
import {
  categoryDisplayName,
  formatReviewMistakes,
  resolveLanguage,
  translate,
} from "../src/i18n";

it.each([
  ["ru", 1, "Разобрать 1 ошибку"],
  ["ru", 2, "Разобрать 2 ошибки"],
  ["ru", 5, "Разобрать 5 ошибок"],
  ["ru", 11, "Разобрать 11 ошибок"],
  ["ru", 21, "Разобрать 21 ошибку"],
  ["uk", 21, "Розібрати 21 помилку"],
  ["uk", 22, "Розібрати 22 помилки"],
  ["de", 2, "2 Fehler ansehen"],
  ["en", 1, "Review 1 mistake"],
  ["tr", 3, "Hataları incele (3)"],
  ["ar", 3, `مراجعة الأخطاء (${(3).toLocaleString("ar")})`],
] as const)(
  "formats review actions in %s for %i mistakes",
  (language, count, label) => {
    vi.stubGlobal("Intl", { PluralRules: undefined });
    try {
      expect(formatReviewMistakes(language, count)).toBe(label);
    } finally {
      vi.unstubAllGlobals();
    }
  },
);

describe("mobile localization", () => {
  it("normalizes supported device locales and falls back to English", () => {
    expect(resolveLanguage("de-DE")).toBe("de");
    expect(resolveLanguage("AR_sa")).toBe("ar");
    expect(resolveLanguage("uk-UA")).toBe("uk");
    expect(resolveLanguage(" UK_ua ")).toBe("uk");
    expect(resolveLanguage("ua")).toBe("en");
    expect(resolveLanguage("fr-FR")).toBe("en");
    expect(resolveLanguage(null)).toBe("en");
  });

  it("translates labels and interpolates values", () => {
    expect(translate("ru", "settings")).toBe("Настройки");
    expect(translate("tr", "itemOfTotal", { current: 3, total: 10 })).toBe(
      "10 sorudan 3",
    );
    expect(categoryDisplayName("Politik", "ar")).toBe("السياسة");
    expect(translate("uk", "settings")).toBe("Налаштування");
    expect(translate("uk", "itemOfTotal", { current: 3, total: 10 })).toBe(
      "3 із 10",
    );
    expect(categoryDisplayName("Politik", "uk")).toBe("Політика");
  });

  it.each([
    [2, "помилки"],
    [5, "помилок"],
    [11, "помилок"],
    [14, "помилок"],
    [21, "помилка"],
    [22, "помилки"],
    [25, "помилок"],
    [112, "помилок"],
  ])("uses the Ukrainian mistake ending for %i attempts", (count, label) => {
    expect(translate("uk", "mistakesPlural", { count })).toBe(label);
  });
});

describe("About the app", () => {
  it.each(["en", "de", "ru", "uk", "tr", "ar"] as const)(
    "identifies the independent app and its sources in %s",
    (language) => {
      expect(translate(language, "independentApp")).toContain("BAMF");
      expect(translate(language, "bamfCatalogue")).toContain("PDF");
      expect(translate(language, "ratingStory")).toContain("Einbürgerungstest");
      expect(translate(language, "ratingThanks")).toContain("Google Play");
      expect(translate(language, "ratingAuthor")).toBeTruthy();
      for (const key of [
        "aboutApp",
        "privacyPolicy",
        "onDeviceData",
        "linkUnavailable",
        "ratingTitle",
        "ratingStory",
        "ratingThanks",
        "ratingWish",
        "rateApp",
        "ratingLater",
        "ratingUnavailable",
      ] as const) {
        expect(translate(language, key).length).toBeGreaterThan(0);
        if (language !== "en")
          expect(translate(language, key)).not.toBe(translate("en", key));
      }
    },
  );
});
