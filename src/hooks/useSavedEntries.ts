
import React, { useState, useEffect, useCallback, useRef } from "react";
import { SavedEntry } from "@/types/dashboard";
import { db } from "@/lib/firebase";
import { useAuth } from "@/contexts/AuthContext";
import {
  collection,
  query,
  where,
  orderBy,
  getDocs,
  addDoc,
  updateDoc,
  deleteDoc,
  doc,
  serverTimestamp
} from "firebase/firestore";
import { toast } from "sonner";
import { entryMatchesQuery } from "@/utils/entrySearch";

const strings = (value: unknown) => Array.isArray(value) ? value.filter(item => typeof item === "string") : [];
const timestamp = (value: unknown) => {
  const date = value && typeof value === "object" && "toDate" in value && typeof value.toDate === "function"
    ? value.toDate() : new Date(typeof value === "string" || typeof value === "number" ? value : NaN);
  return Number.isFinite(date.getTime()) ? date : new Date();
};

export const useSavedEntries = () => {
  const { user, isLoading: authLoading } = useAuth();
  const [savedEntries, setSavedEntries] = useState<SavedEntry[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  const [loadError, setLoadError] = useState(false);
  const fetching = useRef<symbol>();
  const saving = useRef(false);
  const uid = user?.uid;

  const fetchEntries = useCallback(async () => {
    if (authLoading || !uid) return;
    const request = Symbol();
    fetching.current = request;
    try {
      setIsLoading(true);
      setLoadError(false);
      const entriesRef = collection(db, 'entries');
      const q = query(
        entriesRef,
        where('user_id', '==', uid),
        orderBy('updated_at', 'desc')
      );

      const querySnapshot = await getDocs(q);
      if (fetching.current !== request) return;

      // Transform the data to match our SavedEntry type
      const transformedEntries: SavedEntry[] = querySnapshot.docs.map(docSnap => {
        const data = docSnap.data();
        const fields = data.fields || {};
        const category = [fields.category, data.category].find(value => typeof value === "string" && value.trim()) || "Personal";
        const fieldDefinitions = data.field_definitions || [];

        return {
          id: docSnap.id,
          title: typeof data.title === "string" ? data.title : "Untitled",
          fields: {...fields, category},
          tags: strings(data.tags),
          entities: strings(data.entities),
          linked_entries: strings(data.linked_entries),
          summary: typeof data.summary === "string" ? data.summary : undefined,
          action_items: Array.isArray(data.action_items) ? data.action_items.filter(item => typeof item?.text === "string") : [],
          processed: data.processed === true,
          fieldDefinitions,
          category,
          createdAt: timestamp(data.created_at),
          updatedAt: timestamp(data.updated_at),
        };
      });

      setSavedEntries(transformedEntries);
    } catch (error) {
      if (fetching.current !== request) return;
      setLoadError(true);
      toast.error('Failed to fetch entries');
    } finally {
      if (fetching.current === request) {
        fetching.current = undefined;
        setIsLoading(false);
      }
    }
  }, [uid, authLoading]);

  // Keep one write in flight even between React renders.
  const saveEntry = useCallback(async (entry: Omit<SavedEntry, 'id' | 'createdAt' | 'updatedAt'>, editingEntry?: SavedEntry | null) => {
    // Prevent concurrent saves
    if (saving.current) throw new Error("Save already in progress");

    if (!user) {
      throw new Error('No authenticated user');
    }

    saving.current = true;
    setIsSaving(true);
    try {

      if (editingEntry) {
        // Update existing entry
        const entryRef = doc(db, 'entries', editingEntry.id);
        await updateDoc(entryRef, {
          title: entry.title,
          fields: entry.fields,
          field_definitions: entry.fieldDefinitions || null,
          updated_at: serverTimestamp(),
        });

        // Update local state
        const updatedEntry: SavedEntry = {
          ...editingEntry,
          title: entry.title,
          fields: entry.fields,
          fieldDefinitions: entry.fieldDefinitions || [],
          category: (typeof entry.fields?.category === 'string' && entry.fields.category) || 'Personal',
          updatedAt: new Date(),
        };

        setSavedEntries(prev => [updatedEntry, ...prev.filter(e => e.id !== editingEntry.id)]);
        toast.success(`${entry.title} updated in ${updatedEntry.category}.`);
      } else {
        // Insert new entry
        const entriesRef = collection(db, 'entries');
        const docRef = await addDoc(entriesRef, {
          title: entry.title,
          fields: entry.fields,
          field_definitions: entry.fieldDefinitions || null,
          user_id: user.uid,
          created_at: serverTimestamp(),
          updated_at: serverTimestamp(),
        });

        // Add to local state
        const savedEntry: SavedEntry = {
          id: docRef.id,
          title: entry.title,
          fields: entry.fields,
          fieldDefinitions: entry.fieldDefinitions || [],
          category: (typeof entry.fields?.category === 'string' && entry.fields.category) || 'Personal',
          createdAt: new Date(),
          updatedAt: new Date(),
        };

        setSavedEntries(prev => [savedEntry, ...prev.filter(e => e.id !== savedEntry.id)]);
        toast.success(`${entry.title} saved to ${savedEntry.category}.`, {
          description: 'You can find it in All entries and edit details anytime.',
        });
      }
      // A read that started before this write could undo the local change.
      if (fetching.current) void fetchEntries();
    } catch (error) {
      toast.error('Failed to save entry');
      throw error;
    } finally {
      saving.current = false;
      setIsSaving(false);
    }
  }, [user, fetchEntries]);

  // Delete entry from Firebase Firestore
  const deleteEntry = useCallback(async (id: string) => {
    try {
      const entryRef = doc(db, 'entries', id);
      await deleteDoc(entryRef);

      // Remove from local state
      setSavedEntries(prev => prev.filter(entry => entry.id !== id));
      if (fetching.current) void fetchEntries();
      toast.success('Entry deleted successfully!');
    } catch (error) {
      console.error('Error deleting entry:', error);
      toast.error('Failed to delete entry');
      throw error;
    }
  }, [fetchEntries]);

  // Filter entries based on search query - memoized to prevent recalculation on every render
  const filteredEntries = React.useMemo(() => {
    if (!searchQuery) return savedEntries;
    return savedEntries.filter(entry => entryMatchesQuery(entry, searchQuery));
  }, [savedEntries, searchQuery]);

  // Load entries when user is ready
  useEffect(() => {
    setSavedEntries([]);
    if (!authLoading && uid) void fetchEntries();
    else setIsLoading(authLoading);
    return () => { fetching.current = undefined; };
  }, [uid, authLoading, fetchEntries]);

  // Refresh when Nova or quick-capture modifies entries.
  // `saveEntry`/`deleteEntry` update local state optimistically; backend-originated changes use this event.
  useEffect(() => {
    const handler = () => { fetchEntries(); };
    window.addEventListener("nova:entries-changed", handler);
    return () => window.removeEventListener("nova:entries-changed", handler);
  }, [fetchEntries]);

  return {
    savedEntries: filteredEntries,
    allSavedEntries: savedEntries,
    isLoading,
    loadError,
    isSaving,
    searchQuery,
    setSearchQuery,
    saveEntry,
    deleteEntry,
    refreshEntries: fetchEntries,
  };
};
