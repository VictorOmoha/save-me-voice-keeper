import {useEffect, useRef, useState, type FormEvent} from "react";
import {useNavigate} from "react-router-dom";
import {ArrowUpRight, CheckCircle2, Loader2, NotebookPen, Plus} from "lucide-react";
import {Dialog, DialogContent, DialogDescription, DialogTitle} from "@/components/ui/dialog";
import {useAuth} from "@/contexts/AuthContext";
import {useKeyboardShortcuts} from "@/hooks/useKeyboardShortcutsContext";
import {auth} from "@/lib/firebase";
import {getCloudFunctionUrl} from "@/utils/cloudFunctions";
import {KNOWN_CATEGORIES, matchCategory} from "@/utils/categoryMatcher";

// VoiceSessionProvider remounts the workspace on account changes. Keep unfinished
// notes in memory only, and never send anything while someone is typing.
export const QuickCaptureOverlay = () => {
  const {user} = useAuth();
  return user ? <NoteDialog key={user.uid} uid={user.uid} /> : null;
};

function NoteDialog({uid}: {uid: string}) {
  const navigate = useNavigate();
  const {registerShortcut, unregisterShortcut} = useKeyboardShortcuts();
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [selection, setSelection] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [receipt, setReceipt] = useState<{id: string; category: string} | null>(null);
  const suggested = matchCategory(title + " " + content) || "Personal";
  const category = selection || suggested;
  const input = useRef<HTMLInputElement>(null);
  const trigger = useRef<HTMLElement | null>(null);
  const requestId = useRef("");
  const pending = useRef<AbortController | null>(null);

  useEffect(() => {
    const show = () => {
      if (document.querySelector('[role="dialog"][data-state="open"]')) return;
      trigger.current = document.activeElement as HTMLElement | null;
      setOpen(true);
    };
    const close = () => { if (!pending.current) setOpen(false); };
    registerShortcut({key: "c", description: "Quick note", action: show, category: "Actions"});
    window.addEventListener("saveme:quick-capture", show);
    window.addEventListener("nova:close", close);
    return () => {
      unregisterShortcut("c");
      window.removeEventListener("saveme:quick-capture", show);
      window.removeEventListener("nova:close", close);
      pending.current?.abort();
    };
  }, [registerShortcut, unregisterShortcut]);

  function edited() {
    requestId.current = "";
    setError("");
  }
  function reset() {
    edited();
    setTitle("");
    setContent("");
    setSelection("");
  }
  async function save(event: FormEvent) {
    event.preventDefault();
    if (!title.trim() || pending.current) return;
    const controller = new AbortController();
    pending.current = controller;
    setSaving(true);
    setError("");
    const timeout = window.setTimeout(() => controller.abort(), 30000);
    try {
      const token = await auth.currentUser?.getIdToken();
      if (!token || auth.currentUser?.uid !== uid) {
        setError("Sign in again to save this note.");
        return;
      }
      requestId.current ||= crypto.randomUUID();
      const response = await fetch(getCloudFunctionUrl("saveWebNote"), {
        method: "POST", signal: controller.signal,
        headers: {"Content-Type": "application/json", Authorization: "Bearer " + token},
        body: JSON.stringify({title: title.trim(), content: content.trim(), category, requestId: requestId.current}),
      });
      const data = await response.json();
      if (!response.ok || data?.success !== true || typeof data.id !== "string" || !data.id) {
        setError(data?.error?.code === "ENTRY_QUOTA_EXCEEDED" ? "Your plan’s entry limit is full. Free up space or change plans."
          : response.status === 429 ? "Too many saves. Wait a moment, then retry."
          : "Couldn’t confirm the save. Your draft is here. Try again.");
        return;
      }
      if (auth.currentUser?.uid !== uid) return;
      setReceipt({id: data.id, category});
      reset();
      window.dispatchEvent(new CustomEvent("nova:entries-changed", {detail: {actionType: "save_entry", id: data.id}}));
    } catch {
      setError("Couldn’t confirm the save. Check your connection and retry.");
    } finally {
      window.clearTimeout(timeout);
      pending.current = null;
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={value => { if (!pending.current) setOpen(value); }}>
      <DialogContent className="workspace-shell w-[calc(100%-2rem)] max-h-[90dvh] overflow-y-auto rounded-2xl sm:rounded-2xl p-5 sm:p-6"
        onOpenAutoFocus={event => {
          if (input.current) {event.preventDefault(); input.current.focus();}
        }}
        onCloseAutoFocus={event => {
          event.preventDefault();
          trigger.current?.focus();
          setReceipt(null);
        }}>
        <DialogTitle className="flex items-center gap-2">
          {receipt ? <CheckCircle2 className="h-5 w-5 text-primary" /> : <NotebookPen className="h-5 w-5 text-primary" />}
          {receipt ? "Memory saved" : "Quick note"}
        </DialogTitle>
        <DialogDescription role="status">
          {receipt ? "Filed in " + receipt.category + "." : "Choose a collection or use the suggestion. Unfinished notes stay in this tab until you reload or sign out."}
        </DialogDescription>
        {receipt ? <div className="flex flex-wrap gap-3">
          <button autoFocus type="button" className="capture-primary" onClick={() => {
            setOpen(false);
            navigate("/all-entries/" + encodeURIComponent(receipt.id));
          }}>Open memory <ArrowUpRight className="h-4 w-4" /></button>
          <button type="button" className="capture-secondary" onClick={() => {
            setReceipt(null);
            requestAnimationFrame(() => input.current?.focus());
          }}><Plus className="h-4 w-4" />Another note</button>
        </div> :
        <form onSubmit={save} className="space-y-4">
          <fieldset disabled={saving} className="min-w-0 space-y-4">
            <label className="block text-sm font-medium">Title
              <input ref={input} className="capture-field" placeholder="What do you want to remember?" maxLength={200} required
                value={title} onChange={e => {edited(); setTitle(e.target.value);}} />
            </label>
            <label className="block text-sm font-medium">Details (optional)
              <textarea className="capture-field min-h-24 resize-y" rows={4} maxLength={5000} placeholder="Add a name, date or detail…"
                value={content} onChange={e => {edited(); setContent(e.target.value);}}
                onKeyDown={event => {
                  if (event.key === "Enter" && (event.ctrlKey || event.metaKey) && !event.nativeEvent.isComposing) {
                    event.preventDefault();
                    event.currentTarget.form?.requestSubmit();
                  }
                }} />
            </label>
            <label className="block text-sm font-medium">Collection
              <select className="capture-field" value={selection} onChange={e => {edited(); setSelection(e.target.value);}}>
                <option value="">Suggested · {suggested}</option>
                {KNOWN_CATEGORIES.map(name => <option key={name}>{name}</option>)}
              </select>
            </label>
          </fieldset>
          {error && <p className="text-sm text-foreground" role="alert">{error}</p>}
          <div className="flex justify-between gap-2">
            <button className="capture-secondary" type="button" disabled={saving} onClick={() => {reset(); setOpen(false);}}>Discard</button>
            <button type="submit" className="capture-primary" disabled={saving || !title.trim()}>
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}{saving ? "Saving…" : error ? "Retry save" : "Save memory"}
            </button>
          </div>
        </form>}
      </DialogContent>
    </Dialog>
  );
}
export default QuickCaptureOverlay;
