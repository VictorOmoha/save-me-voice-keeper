import {act, cleanup, renderHook, waitFor} from "@testing-library/react";
import {afterEach, beforeEach, describe, expect, it, vi} from "vitest";
import {useDashboard} from "./useDashboard";

const mocks = vi.hoisted(() => ({read: vi.fn(), add: vi.fn()}));
vi.mock("@/contexts/AuthContext", () => ({useAuth: () => ({user: {uid: "alex"}, isLoading: false})}));
vi.mock("@/lib/firebase", () => ({db: {}}));
vi.mock("firebase/firestore", () => ({
  collection: vi.fn(), query: vi.fn(), where: vi.fn(), orderBy: vi.fn(),
  getDocs: mocks.read, addDoc: mocks.add, serverTimestamp: vi.fn(),
}));
vi.mock("sonner", () => ({toast: {success: vi.fn(), error: vi.fn()}}));

const entry = {title: "Train", fields: {category: "Personal"}};
const snapshot = {docs: [{id: "train", data: () => ({
  ...entry, summary: "Platform three", tags: ["ticket"], action_items: [{text: "Pack umbrella"}],
})}]};
beforeEach(() => {
  mocks.read.mockReset().mockResolvedValue(snapshot);
  mocks.add.mockReset().mockResolvedValue({id: "train"});
});
afterEach(cleanup);

describe("Dashboard persistence", () => {
  it("distinguishes a failed load from an empty library and searches enrichment after retry", async () => {
    mocks.read.mockRejectedValueOnce(new Error("offline"));
    const {result} = renderHook(useDashboard);
    await waitFor(() => expect(result.current.loadError).toBe(true));
    await act(() => result.current.refreshEntries());
    expect(result.current.loadError).toBe(false);
    act(() => result.current.setSearchQuery("ticket platform umbrella"));
    expect(result.current.savedEntries.map(e => e.id)).toEqual(["train"]);
    act(() => result.current.setSearchQuery("other"));
    expect(result.current.savedEntries).toEqual([]);
    expect(result.current.allSavedEntries).toHaveLength(1);
  });

  it("keeps the editor open on failure until a confirmed write", async () => {
    mocks.read.mockResolvedValueOnce({docs: []});
    mocks.add.mockRejectedValueOnce(new Error("offline"));
    const {result} = renderHook(useDashboard);
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    act(() => result.current.handleAddEntry());
    await act(async () => { expect(await result.current.saveEntry(entry)).toBe(false); });
    expect(result.current.showAddEntry).toBe(true);
    await act(async () => { expect(await result.current.saveEntry(entry)).toBe(true); });
    expect(result.current.showAddEntry).toBe(false);
    expect(result.current.savedEntries).toHaveLength(1);
  });

  it("ignores an older empty snapshot that resolves after a save", async () => {
    let release!: (value: {docs: []}) => void;
    mocks.read.mockReturnValueOnce(new Promise(resolve => { release = resolve; }));
    const {result} = renderHook(useDashboard);
    await act(async () => { await result.current.saveEntry(entry); });
    await act(async () => { release({docs: []}); });
    expect(result.current.savedEntries.map(e => e.id)).toEqual(["train"]);
    expect(result.current.isLoading).toBe(false);
  });
});
