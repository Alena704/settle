import { describe, expect, it } from "vitest";
import { ASSISTANT_SUGGESTIONS, CHECKIN_ASSISTANT_PROMPT, validateAssistantQuestion } from "@/lib/assistant/checkin";

describe("Settle check-in assistant input", () => {
  it("accepts an ordinary question and trims spaces", () => {
    expect(validateAssistantQuestion("  Не могу найти вход  ")).toBe("Не могу найти вход");
  });
  it("rejects empty and invalid inputs", () => {
    expect(validateAssistantQuestion(" ")).toBeNull();
    expect(validateAssistantQuestion(42)).toBeNull();
    expect(validateAssistantQuestion("a".repeat(701))).toBeNull();
  });
  it("gives common check-in questions", () => {
    expect(ASSISTANT_SUGGESTIONS).toHaveLength(3);
  });
  it("prohibits disclosure and unauthorized actions in the system prompt", () => {
    expect(CHECKIN_ASSISTANT_PROMPT).toContain("коды доступа");
    expect(CHECKIN_ASSISTANT_PROMPT).toContain("изменить бронирование");
    expect(CHECKIN_ASSISTANT_PROMPT).toContain("персонал");
  });
});
