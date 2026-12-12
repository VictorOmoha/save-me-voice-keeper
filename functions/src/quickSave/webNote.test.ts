import {randomUUID} from "node:crypto";
import {describe, expect, it} from "vitest";
import {parseWebNote} from "./webNote";

const note = {requestId: randomUUID(), title: "  Trip budget ", content: " Compare fares ", category: "Finance"};
describe("Web note input", () => {
  it("accepts only note fields and trims the title and body", () => {
    expect(parseWebNote({...note, user_id: "ignored", source: "other"}))
      .toEqual({...note, title: "Trip budget", content: "Compare fares"});
  });
  it.each([{title: " "}, {content: []}, {category: "Unknown"}, {requestId: ""}, {title: "a".repeat(201)}, {content: "a".repeat(5001)}])(
    "rejects invalid or oversized input %#", override => {
      expect(() => parseWebNote({...note, ...override})).toThrow();
    });
});
