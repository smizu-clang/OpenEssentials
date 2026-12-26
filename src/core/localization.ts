import { type PropertyStore } from "./data.js";
import { SettingsManager, type Setting } from "./settings.js";

export type Language = "en" | "ja";
export const languageSetting: Setting<Language> = {
  key: "language",
  scope: "player",
  defaultValue: "en",
  valid: (value): value is Language => value === "en" || value === "ja",
};

const translations: Record<Language, Record<string, string>> = {
  en: { "ui.cancelled": "Cancelled", "ui.busy": "A form is already open." },
  ja: {
    "ui.cancelled": "キャンセルしました",
    "ui.busy": "フォームは既に開いています。",
  },
};

export class LocalizationManager {
  constructor(private readonly settings: SettingsManager) {}
  register(
    language: Language,
    entries: Readonly<Record<string, string>>,
  ): void {
    Object.assign(translations[language], entries);
  }
  translate(key: string, player?: PropertyStore): string {
    const language = player ? this.settings.get(languageSetting, player) : "en";
    return translations[language][key] ?? translations.en[key] ?? key;
  }
  setLanguage(language: Language, player: PropertyStore): boolean {
    return this.settings.set(languageSetting, language, player);
  }
}

export function fillTemplate(
  template: string,
  values: Readonly<Record<string, string>>,
): string {
  return template.replace(/\{([a-z]+)\}/g, (match, key: string) =>
    Object.hasOwn(values, key) ? (values[key] ?? match) : match,
  );
}
