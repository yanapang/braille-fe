import type { BrailleConversion, TranslatorService } from "../types";
import { toGrade2Braille } from "./braille";

const EMPTY_CONVERSION: BrailleConversion = {
  grade1Braille: "",
  grade2Braille: "",
  notes: [],
  translationStandard: "UEB-2024",
  translatorVersion: "",
  translationMode: "remote",
};

export function createEmptyConversion(): BrailleConversion {
  return { ...EMPTY_CONVERSION };
}

export class ApiTranslatorService implements TranslatorService {
  constructor(private readonly baseUrl = "/api") {}

  async translateText(text: string): Promise<BrailleConversion> {
    const normalized = text.trim();
    if (!normalized) {
      return createEmptyConversion();
    }

    const response = await fetch(`${this.baseUrl}/translate`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ text }),
    });

    if (!response.ok) {
      const payload = (await response.json().catch(() => null)) as { error?: string } | null;
      const detail = payload?.error ? `: ${payload.error}` : "";
      throw new Error(`Translation API returned ${response.status}${detail}`);
    }

    return (await response.json()) as BrailleConversion;
  }
}

export class LocalPrototypeTranslator implements TranslatorService {
  async translateText(text: string): Promise<BrailleConversion> {
    if (!text.trim()) {
      return createEmptyConversion();
    }

    return {
      ...toGrade2Braille(text),
      translationStandard: "Prototype Grade 2",
      translatorVersion: "local-handcrafted",
      translationMode: "prototype",
    };
  }
}
