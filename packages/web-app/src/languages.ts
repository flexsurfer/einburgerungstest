import type { AppLanguage } from "@ebtest/shared/uklad";

// Native option menus only support text. Other controls use the site's SVGs.
export const languageFlags = {
  de: "🇩🇪",
  en: "🇬🇧",
  ru: "🇷🇺",
  tr: "🇹🇷",
  ar: "🇦🇪",
  uk: "🇺🇦",
} satisfies Record<AppLanguage, string>;

export const languageOrder = Object.keys(languageFlags) as AppLanguage[];
