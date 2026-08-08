import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it } from "vitest";
import { LocalRecordRepository } from "../services/storage";

describe("local record repository", () => {
  beforeEach(() => {
    indexedDB.deleteDatabase("braille-inspector");
  });

  it("saves and lists records", async () => {
    const repository = new LocalRecordRepository();
    await repository.saveRecord({
      text: "with",
      grade1Braille: "⠺⠊⠞⠓",
      grade2Braille: "⠾",
      photoDataUrl: null,
      photoName: null,
      matchStatus: "match",
      collection: "Lobby",
      translationStandard: "UEB-2024",
      translatorVersion: "liblouis-3.2.0",
      translationMode: "remote",
    });

    const records = await repository.listRecords();
    expect(records).toHaveLength(1);
    expect(records[0]?.collection).toBe("Lobby");
    expect(records[0]?.matchStatus).toBe("match");
    expect(records[0]?.translationStandard).toBe("UEB-2024");
  });
});
