import React, { useState, useEffect, useRef } from "react";
import { Input } from "@/components/ui/input";
import { SavedEntry } from "@/types/dashboard";
import { Search, Clock, TrendingUp, FileText, Hash, Grid, Zap, X } from "lucide-react";
import { useIntelligentSearch } from "@/hooks/useIntelligentSearch";
import { SearchSuggestion } from "@/utils/searchIntelligence";
import { searchAnalyticsService } from "@/services/searchAnalytics";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { useAuth } from "@/contexts/AuthContext";

interface SmartSearchProps {
  entries: SavedEntry[];
  searchQuery: string;
  onSearchChange: (value: string) => void;
  onSubmitQuery?: (query: string) => void;
  onSuggestionSelect?: (suggestion: SearchSuggestion) => void;
  onEntrySelect?: (entry: SavedEntry) => void;
  placeholder?: string;
  className?: string;
}

export const SmartSearch: React.FC<SmartSearchProps> = ({
  entries,
  searchQuery,
  onSearchChange,
  onSubmitQuery,
  onSuggestionSelect,
  onEntrySelect,
  placeholder = "🔍 Search with AI intelligence...",
  className = ""
}) => {
  const { user } = useAuth();
  const [isOpen, setIsOpen] = useState(false);
  const listId = React.useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const suggestionsRef = useRef<HTMLDivElement>(null);

  const {
    suggestions,
    isLoading,
    selectedIndex,
    clearSuggestions,
    searchQuery: suggestionQuery,
    handleSearchChange,
    handleSuggestionSelect,
    handleKeyDown,
  } = useIntelligentSearch({
    entries,
    onSuggestionSelect,
    onSearchChange,
    debounceMs: 200
  });

  const expanded = isOpen && searchQuery === suggestionQuery && suggestions.length > 0;
  useEffect(() => {
    if (expanded && selectedIndex >= 0) {
      suggestionsRef.current?.children[selectedIndex]?.scrollIntoView?.({block: "nearest"});
    }
  }, [expanded, selectedIndex]);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setIsOpen(true);
    handleSearchChange(e.target.value);
  };

  const close = () => {
    setIsOpen(false);
    clearSuggestions();
  };

  const onSuggestionClick = (suggestion: SearchSuggestion) => {
    close();
    if (suggestion.type === 'entry' && onEntrySelect && suggestion.entryId) {
      const entry = entries.find(e => e.id === suggestion.entryId);
      if (entry) {
        void searchAnalyticsService.trackEntryOpened(entry.id, searchQuery, user);
        onEntrySelect(entry);
        return;
      }
    }
    void handleSuggestionSelect(suggestion);
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.nativeEvent.isComposing) return;
    if (e.key === "Escape") {
      e.stopPropagation();
      if (!expanded) handleSearchChange("");
      close();
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (expanded && suggestions[selectedIndex]) onSuggestionClick(suggestions[selectedIndex]);
      else {
        close();
        if (searchQuery.trim()) onSubmitQuery?.(searchQuery.trim());
      }
    } else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      setIsOpen(true);
      handleKeyDown(e);
    }
  };

  const getSuggestionIcon = (type: SearchSuggestion['type']) => {
    switch (type) {
      case 'entry': return <FileText className="w-4 h-4" />;
      case 'field': return <Hash className="w-4 h-4" />;
      case 'category': return <Grid className="w-4 h-4" />;
      case 'recent': return <Clock className="w-4 h-4" />;
      case 'popular': return <TrendingUp className="w-4 h-4" />;
      case 'completion': return <Zap className="w-4 h-4" />;
      default: return <Search className="w-4 h-4" />;
    }
  };

  const highlightMatch = (text: string, query: string) => {
    if (!query.trim()) return text;
    const regex = new RegExp(`(${query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'gi');
    const parts = text.split(regex);
    return (
      <span>
        {parts.map((part, index) =>
          index % 2 === 1 ? (
            <mark key={index} className="bg-primary/20 text-primary font-medium">
              {part}
            </mark>
          ) : part
        )}
      </span>
    );
  };

  return (
    <div className={`relative ${className}`}>
      <div className="relative group">
        <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground w-4 h-4" />
        <Input
          ref={inputRef}
          type="text"
          aria-label="Search memories"
          data-search-input
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={expanded}
          aria-controls={expanded ? listId : undefined}
          aria-activedescendant={expanded && selectedIndex >= 0 ? listId + "-" + selectedIndex : undefined}
          placeholder={placeholder}
          value={searchQuery}
          onChange={handleInputChange}
          onKeyDown={onKeyDown}
          onFocus={() => setIsOpen(true)}
          onBlur={() => setIsOpen(false)}
          className="pl-10 pr-12 py-2 w-full transition-all duration-300 ease-in-out focus:ring-2 focus:ring-primary/20"
          autoComplete="off"
        />
        {searchQuery && (
          <button type="button" aria-label="Clear search text" className="absolute inset-y-0 right-0 grid w-11 place-items-center rounded-xl text-muted-foreground hover:text-foreground"
            onClick={() => {handleSearchChange(""); close(); inputRef.current?.focus();}}>
            <X className="h-4 w-4" />
          </button>
        )}
        {isLoading && (
          <div className="absolute right-11 top-1/2 transform -translate-y-1/2">
            <div className="w-3 h-3 border border-primary border-t-transparent rounded-full animate-spin" />
          </div>
        )}
      </div>

      {expanded && (
        <div 
          ref={suggestionsRef} id={listId} role="listbox" aria-label="Search suggestions"
          className="absolute top-full left-0 right-0 mt-1 bg-background/95 backdrop-blur-sm border border-border rounded-md shadow-xl max-h-80 overflow-y-auto z-50"
        >
          {suggestions.map((suggestion, index) => (
            <div
              key={suggestion.id}
              role="option" id={listId + "-" + index} aria-selected={selectedIndex === index}
              onMouseDown={event => event.preventDefault()}
              className={`px-3 py-2 cursor-pointer transition-all duration-200 hover:bg-accent/50 hover:text-accent-foreground ${
                index === selectedIndex ? 'bg-accent text-accent-foreground' : ''
              }`}
              onClick={() => onSuggestionClick(suggestion)}
            >
              <div className="flex items-center gap-2">
                <span className={`text-muted-foreground ${suggestion.type === 'completion' ? 'text-primary' : ''}`}>
                  {getSuggestionIcon(suggestion.type)}
                </span>
                <div className="flex-1 min-w-0">
                  <div className="font-medium truncate">
                    {highlightMatch(suggestion.title, searchQuery)}
                  </div>
                  {suggestion.matchText !== suggestion.title && (
                    <div className="text-sm text-muted-foreground truncate">
                      {highlightMatch(suggestion.matchText, searchQuery)}
                    </div>
                  )}
                </div>
                {suggestion.category && <span className="text-xs text-muted-foreground">{suggestion.category}</span>}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export const SmartSearchWithBoundary: React.FC<SmartSearchProps> = (props) => (
  <ErrorBoundary fallback={
    <div className="relative">
      <div className="relative group">
        <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground w-4 h-4" />
        <Input
          type="text"
          placeholder={props.placeholder || "🔍 Search..."}
          value={props.searchQuery}
          onChange={(e) => props.onSearchChange(e.target.value)}
          className="pl-10 pr-4 py-2 w-full"
          data-search-input aria-label="Search memories"
          onKeyDown={event => { if (event.key === "Enter") props.onSubmitQuery?.(props.searchQuery); }}
        />
      </div>
      <div className="text-sm text-muted-foreground mt-1">Search temporarily unavailable</div>
    </div>
  }>
    <SmartSearch {...props} />
  </ErrorBoundary>
);

// Export both versions for flexibility
export { SmartSearch as SmartSearchRaw };
export default SmartSearchWithBoundary;
