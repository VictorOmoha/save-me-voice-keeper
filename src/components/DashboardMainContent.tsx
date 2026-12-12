import React, {useState} from "react";
import {useNavigate} from "react-router-dom";
import {Mic, Plus, Upload, ArrowUpRight, FolderOpen, NotebookPen, ChevronRight, Lightbulb} from "lucide-react";
import {Waveform} from "@/components/voice/Waveform";
import {useVoiceSession} from "@/contexts/VoiceSessionContext";
import {EnhancedRecentEntries} from "@/components/entries";
import {StatsCards} from "@/components/StatsCards";
import {SavedEntry} from "@/types/dashboard";
import {DashboardIntelligencePanel} from "@/components/dashboard/DashboardIntelligencePanel";
import {SharedMemoryPanel} from "@/components/dashboard/SharedMemoryPanel";
import {TaskReminderCard} from "@/components/task-reminders/TaskReminderCard";
import {useCategoryFilter} from "@/components/categoryView/useCategoryFilter";
import {trackActivationEvent} from "@/lib/analytics";

interface DashboardMainContentProps {
  isLoading?: boolean;
  loadError?: boolean;
  onRetry?: () => void;
  userName?: string;
  userTier?: string;
  savedEntries: SavedEntry[];
  allEntries?: SavedEntry[];
  searchQuery: string;
  onSearchChange: (value: string) => void;
  onCategorySelect: (category: string) => void;
  onAddEntry: () => void;
  onCreateDocument: () => void;
  onEditEntry: (entry: SavedEntry) => void;
  onFillEntry: (entry: SavedEntry) => void;
  onUseAsTemplate: (entry: SavedEntry) => void;
  onDeleteEntry: (id: string) => void;
  onViewAllEntries: () => void;
  onViewDocument?: (entry: SavedEntry) => void;
}


export const DashboardMainContent: React.FC<DashboardMainContentProps> = ({
  isLoading = false, loadError, onRetry, userName, userTier, savedEntries, allEntries = savedEntries, searchQuery, onSearchChange, onCategorySelect, onAddEntry, onCreateDocument,
  onEditEntry, onFillEntry, onUseAsTemplate, onDeleteEntry, onViewAllEntries, onViewDocument,
}) => {
  const navigate = useNavigate();
  const [showWorkspaceDetails, setShowWorkspaceDetails] = useState(false);
  const {filterEntriesByCategory} = useCategoryFilter();
  const {status, inputLevelRef, isConnected} = useVoiceSession();
  const searching = !!searchQuery.trim();
  const capture = React.useRef<HTMLButtonElement>(null);
  // The floating microphone still follows users below the dashboard capture area.
  React.useEffect(() => {
    const button = capture.current;
    if (!button || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(([entry]) => {
      button.toggleAttribute("data-capture-visible", entry.isIntersecting);
    });
    observer.observe(button);
    return () => observer.disconnect();
  }, [searching]);
  const isFirstMemory = !isLoading && !loadError && allEntries.length === 0;
  const openVoice = () => {
    trackActivationEvent("brain_dump_start_clicked", {source: "dashboard_first_memory_path"});
    navigate("/voice-capture");
  };
  return (
    <div className="space-y-6">
      <header className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="truncate text-2xl md:text-[30px] font-semibold tracking-tight leading-tight">
            {isFirstMemory ? "Welcome" : "Welcome back"}{userName ? ", " + userName.split(/[ @]/)[0] : ""}.
          </h1>
          <p className="mt-1.5 text-sm text-muted-foreground">
            {searching ? "Search across your saved memories." : isFirstMemory ? "Start with one thing you want to remember." : "What’s on your mind?"}
          </p>
        </div>
        {userTier && <span className="shrink-0 rounded-full border border-border/70 px-3 py-1.5 text-xs capitalize text-muted-foreground">{userTier} plan</span>}
      </header>

      {!searching && <section aria-label="Capture a memory" className="workspace-panel grid overflow-hidden min-[1000px]:grid-cols-[1.2fr_1fr]">
        <button ref={capture} type="button" onClick={openVoice} className="group flex flex-col items-center justify-center bg-gradient-to-br from-primary/[.13] via-primary/[.045] to-transparent px-4 py-5 hover:bg-primary/[.04] focus-visible:!outline-offset-[-4px]">
          <span className="relative flex h-24 w-full max-w-md items-center justify-center">
            <Waveform status={status} compact levelRef={inputLevelRef} />
            <span className="relative grid h-16 w-16 place-items-center rounded-full bg-primary text-primary-foreground shadow-lg shadow-primary/25 ring-8 ring-primary/10 transition-transform group-hover:scale-105"><Mic className="h-7 w-7" /></span>
          </span>
          <span className="mt-1 text-lg font-semibold tracking-tight">{isConnected ? "Return to Nova" : "Talk to Nova"}</span>
          <span className="mt-1 text-sm text-muted-foreground">Save a thought or ask about a memory</span>
        </button>
        <div className="grid border-t border-border/60 px-3 py-2 min-[1000px]:border-l min-[1000px]:border-t-0">
          {[
            {label: "Quick note", hint: "Write a title and save", icon: NotebookPen, action: () => window.dispatchEvent(new Event("saveme:quick-capture"))},
            {label: "New memory", hint: "Add fields, images or tables", icon: Plus, action: onAddEntry},
            {label: "Upload document", hint: "Keep a file with your notes", icon: Upload, action: onCreateDocument},
          ].map(({label, hint, icon: Icon, action}) => (
            <button key={label} type="button" aria-label={label} onClick={action} className="group flex min-h-16 items-center gap-3 rounded-xl p-2.5 text-left transition-colors hover:bg-muted/60">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-primary/[.08] text-primary"><Icon className="h-[18px] w-[18px]" /></span>
              <span className="flex-1"><span className="block text-sm font-semibold">{label}</span><span className="mt-0.5 block text-xs text-muted-foreground">{hint}</span></span>
              {label === "Quick note" && <kbd className="hidden rounded border px-1.5 py-0.5 text-xs text-muted-foreground md:block">C</kbd>}
              <ChevronRight className="h-4 w-4 text-muted-foreground group-hover:text-primary" />
            </button>
          ))}
        </div>
      </section>}

      {loadError && <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border p-4 text-sm">
        Couldn’t load your memories. <button type="button" className="capture-secondary" onClick={onRetry}>Try again</button>
      </div>}
      {isLoading ? <p role="status" className="text-sm text-muted-foreground">Loading your memories…</p> : isFirstMemory && !searchQuery.trim() ? (
        <section className="flex items-start gap-3 py-2 text-sm leading-relaxed text-muted-foreground" aria-label="Your first memory">
          <Lightbulb className="mt-1 h-5 w-5 shrink-0 text-primary" />
          <div><h2 className="font-semibold text-foreground">Try saying this to Nova</h2>
          <p className="mt-1">“Remember that the spare keys are in the blue drawer.”</p>
          <p className="mt-1">Once saved, search for “keys” to find the note here.</p></div>
        </section>
      ) : loadError && !allEntries.length ? null : <><div className="grid items-start gap-6 min-[1180px]:grid-cols-[minmax(0,1fr)_280px] 2xl:grid-cols-[minmax(0,1fr)_320px]">
        <div className="min-w-0 space-y-6">
          <EnhancedRecentEntries entries={savedEntries} maxEntries={searchQuery ? 20 : 5} onEdit={onEditEntry} onFill={onFillEntry} onUseAsTemplate={onUseAsTemplate} onDelete={onDeleteEntry} onView={onViewDocument} onViewAll={onViewAllEntries} title={searchQuery ? "Search results" : "Recent memories"} showViewToggle searchQuery={searchQuery} onClearSearch={() => onSearchChange("")} />
          <section aria-labelledby="collections-heading">
            <div className="mb-3 flex items-center justify-between gap-3">
              <h2 id="collections-heading" className="text-sm font-semibold">Browse your collections</h2>
              <button type="button" onClick={onViewAllEntries} className="inline-flex min-h-9 items-center gap-1 text-xs text-muted-foreground hover:text-primary">All entries<ArrowUpRight className="h-3.5 w-3.5" /></button>
            </div>
            <div className="flex flex-wrap gap-2">
              {["Documents", "Health", "Contacts", "Finance", "Personal"].map((name) => <button type="button" key={name} onClick={() => onCategorySelect(name)} className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-border/70 bg-card px-3 text-xs font-medium hover:border-primary/40 hover:bg-primary/5">
                <FolderOpen className="h-3.5 w-3.5 text-muted-foreground" />{name}<span className="ml-1 text-muted-foreground tabular-nums">{filterEntriesByCategory(allEntries, name).length}</span>
              </button>)}
            </div>
          </section>
        </div>
        <aside aria-label="Your day" className="min-w-0 space-y-4">
          <DashboardIntelligencePanel entries={allEntries} compact />
          <details className="workspace-panel group">
            <summary className="cursor-pointer px-5 py-4 text-sm font-medium marker:text-muted-foreground">Create a reminder</summary>
            <div className="px-3 pb-3"><TaskReminderCard compact /></div>
          </details>
          <div className="px-1 text-xs leading-relaxed text-muted-foreground"><span className="font-medium text-foreground">One ongoing conversation.</span> Open Nova from any page to pick up where you left off.</div>
        </aside>
      </div>

      <details className="border-t border-border/60 pt-5" onToggle={(event) => setShowWorkspaceDetails(event.currentTarget.open)}>
        <summary className="cursor-pointer text-sm font-medium text-muted-foreground marker:text-muted-foreground">Workspace details & connected memory</summary>
        {showWorkspaceDetails && <div className="mt-5 space-y-6"><StatsCards totalEntries={allEntries.length} entries={allEntries} userTier={userTier} /><SharedMemoryPanel /></div>}
      </details>
      </>}
    </div>
  );
};
