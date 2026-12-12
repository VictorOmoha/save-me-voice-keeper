import {afterEach, beforeEach, describe, expect, it, vi} from "vitest";
import {cleanup, fireEvent, render, screen, waitFor} from "@testing-library/react";
import {MemoryRouter} from "react-router-dom";
import {QuickCaptureOverlay} from "../QuickCaptureOverlay";
import {KeyboardShortcutsProvider} from "@/contexts/KeyboardShortcutsContext";

const state = vi.hoisted(() => ({user: {uid: "alex", getIdToken: vi.fn()} as {uid: string; getIdToken: ReturnType<typeof vi.fn>} | null}));
vi.mock("@/contexts/AuthContext", () => ({useAuth: () => ({user: state.user})}));
vi.mock("@/lib/firebase", () => ({auth: {get currentUser() {return state.user;}}}));
const request = vi.fn();
const tree = () => <MemoryRouter><KeyboardShortcutsProvider><QuickCaptureOverlay /></KeyboardShortcutsProvider></MemoryRouter>;
const open = () => fireEvent.keyDown(document.body, {key: "c"});
const write = () => fireEvent.change(screen.getByLabelText("Title"), {target: {value: "Trip budget"}});
const button = (name: string) => screen.getByRole("button", {name});
const success = () => ({ok: true, json: async () => ({success: true, id: "saved-1"})});

beforeEach(() => {
  state.user = {uid: "alex", getIdToken: vi.fn().mockResolvedValue("test")};
  vi.stubGlobal("fetch", request.mockReset());
});
afterEach(() => {cleanup(); vi.unstubAllGlobals();});

describe("Quick note", () => {
  it("suggests a collection locally and preserves an unfinished draft on close", async () => {
    render(tree()); open(); write();
    expect(screen.getByText("Suggested · Finance")).toBeTruthy();
    fireEvent.click(button("Close"));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    open();
    expect(screen.getByLabelText("Title")).toHaveProperty("value", "Trip budget");
    expect(request).not.toHaveBeenCalled();
  });
  it("keeps the draft on failure and reuses its request ID on retry", async () => {
    request.mockRejectedValueOnce(new Error("offline")).mockResolvedValueOnce(success());
    render(tree()); open(); write();
    fireEvent.change(screen.getByLabelText("Collection"), {target: {value: "Personal"}});
    fireEvent.click(button("Save memory"));
    expect(await screen.findByRole("alert")).toBeTruthy();
    expect(screen.getByLabelText("Title")).toHaveProperty("value", "Trip budget");
    fireEvent.click(button("Retry save"));
    expect(await screen.findByText("Filed in Personal.")).toBeTruthy();
    expect(request.mock.calls[0][0]).toMatch(/\/saveWebNote$/);
    expect(request.mock.calls[0][1].body).toBe(request.mock.calls[1][1].body);
    expect(button("Open memory")).toBeTruthy();
  });
  it("guards duplicate submission and requires a confirmed entry id", async () => {
    request.mockResolvedValueOnce({ok: true, json: async () => ({success: true})});
    render(tree()); open(); write();
    const form = button("Save memory").closest("form")!;
    fireEvent.submit(form); fireEvent.submit(form);
    await screen.findByRole("alert");
    expect(request).toHaveBeenCalledOnce();
    expect(screen.queryByText("Memory saved")).toBeNull();
  });
  it("clears drafts when the session ends and ignores anonymous shortcuts", async () => {
    const {rerender} = render(tree()); open(); write();
    state.user = null; rerender(tree()); open();
    expect(screen.queryByRole("dialog")).toBeNull();
    state.user = {uid: "other", getIdToken: vi.fn()}; rerender(tree()); open();
    expect(screen.getByLabelText("Title")).toHaveProperty("value", "");
  });
});
