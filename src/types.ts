export type MatchStatus = "unset" | "match" | "not_match";
export type TranslationMode = "remote" | "prototype";

export interface BrailleConversion {
  grade1Braille: string;
  grade2Braille: string;
  notes: string[];
  translationStandard: string;
  translatorVersion: string;
  translationMode: TranslationMode;
}

export interface SavedRecord {
  id: string;
  text: string;
  grade1Braille: string;
  grade2Braille: string;
  photoDataUrl: string | null;
  photoName: string | null;
  matchStatus: MatchStatus;
  collection: string | null;
  createdAt: string;
  translationStandard: string;
  translatorVersion: string;
  translationMode: TranslationMode;
}

export interface RecordDraft {
  text: string;
  grade1Braille: string;
  grade2Braille: string;
  photoDataUrl: string | null;
  photoName: string | null;
  matchStatus: MatchStatus;
  collection: string | null;
  translationStandard: string;
  translatorVersion: string;
  translationMode: TranslationMode;
}

export interface RecordRepository {
  saveRecord(record: RecordDraft): Promise<SavedRecord>;
  listRecords(): Promise<SavedRecord[]>;
  getRecord(id: string): Promise<SavedRecord | undefined>;
  deleteRecord(id: string): Promise<void>;
}

export interface TranslatorService {
  translateText(text: string): Promise<BrailleConversion>;
}
