import {useState} from "react";
import {afterEach, describe, expect, it, vi} from "vitest";
import {cleanup, fireEvent, render, screen} from "@testing-library/react";
import {SmartSearch} from "../SmartSearch";

vi.mock("@/contexts/AuthContext", () => ({useAuth: () => ({user: null})}));
vi.mock("@/services/searchAnalytics", () => ({searchAnalyticsService: {trackEntryOpened: vi.fn()}}));
const entry = {id: "1", title: "Weekend", fields: {content: "Book a cabin"}, createdAt: new Date(), updatedAt: new Date()};
const submit = vi.fn(), select = vi.fn();
function Search() {
  const [query, setQuery] = useState("");
  return <SmartSearch entries={[entry]} searchQuery={query} onSearchChange={setQuery} onSubmitQuery={submit} onEntrySelect={select} />;
}
afterEach(() => {cleanup(); vi.clearAllMocks();});

describe("Workspace search", () => {
  it("submits unselected queries immediately, even without any matches", () => {
    render(<Search />);
    const box = screen.getByRole("combobox");
    fireEvent.change(box, {target: {value: "trains"}});
    fireEvent.keyDown(box, {key: "Enter"});
    expect(submit).toHaveBeenCalledWith("trains");
    fireEvent.click(screen.getByLabelText("Clear search text"));
    expect(box).toHaveProperty("value", "");
    expect(document.activeElement).toBe(box);
  });
  it("announces the selected suggestion and opens it with Enter", async () => {
    render(<Search />);
    const box = screen.getByRole("combobox");
    fireEvent.change(box, {target: {value: "cabin"}});
    const option = await screen.findByRole("option", {name: /Weekend/});
    fireEvent.keyDown(box, {key: "ArrowDown"});
    expect(box.getAttribute("aria-activedescendant")).toBe(option.id);
    fireEvent.keyDown(box, {key: "Enter"});
    expect(select).toHaveBeenCalledWith(entry);
    expect(submit).not.toHaveBeenCalled();
  });
});
