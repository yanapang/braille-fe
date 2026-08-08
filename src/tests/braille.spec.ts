import { describe, expect, it } from "vitest";
import { toGrade1Braille, toGrade2Braille } from "../services/braille";

describe("grade 1 conversion", () => {
  it("converts plain letters", () => {
    expect(toGrade1Braille("cat")).toBe("⠉⠁⠞");
  });

  it("adds number sign once for consecutive digits", () => {
    expect(toGrade1Braille("2026")).toBe("⠼⠃⠚⠃⠋");
  });

  it("marks capitalization", () => {
    expect(toGrade1Braille("Braille")).toBe("⠠⠃⠗⠁⠊⠇⠇⠑");
  });
});

describe("grade 2 conversion", () => {
  it("prioritizes whole-word contractions", () => {
    expect(toGrade2Braille("the").grade2Braille).toBe("⠮");
  });

  it("keeps grade 1 as reference output", () => {
    const conversion = toGrade2Braille("with");
    expect(conversion.grade1Braille).toBe("⠺⠊⠞⠓");
    expect(conversion.grade2Braille).toBe("⠾");
  });

  it("applies common groupsigns inside words", () => {
    expect(toGrade2Braille("wish").grade2Braille).toBe("⠺⠊⠩");
    expect(toGrade2Braille("change").grade2Braille).toBe("⠡⠁⠝⠛⠑");
  });

  it("uses strong contractions inside longer words", () => {
    expect(toGrade2Braille("within").grade2Braille).toBe("⠾⠊⠝");
    expect(toGrade2Braille("therefore").grade2Braille).toBe("⠮⠗⠿⠑");
  });
});
