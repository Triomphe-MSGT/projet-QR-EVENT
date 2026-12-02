import React, { useState, useMemo, useRef } from "react";
import { searchUsers } from "../../../services/adminService";
import { Trash2, Loader2, UserX, Plus, Search } from "lucide-react";
import Modal from "../../../components/ui/modal";
import { debounce } from "lodash";
import {
  useAddParticipant,
  useRemoveParticipant,
} from "../../../hooks/useEvents";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

const ParticipantManagementModal = ({ event, onClose }) => {
  const removeMutation = useRemoveParticipant();
  const addMutation = useAddParticipant();
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState([]);
  const [isSearching, setIsSearching] = useState(false);
  const participants = event.participants || [];
  const participantsListRef = useRef(null);

  /**
   * Handles the removal of a participant from the event.
   */
  const handleRemove = (participantId, participantName) => {
    if (window.confirm(`Retirer "${participantName}" de cet événement ?`)) {
      removeMutation.mutate(
        { eventId: event.id, participantId },
        {
          onError: (err) =>
            alert(`Erreur: ${err.response?.data?.error || err.message}`),
        }
      );
    }
  };

  /**
   * Handles the addition of a new participant to the event.
   */
  const handleAdd = (participant) => {
    if (
      participants.some(
        (p) => p._id === participant._id || p.id === participant.id
      )
    ) {
      alert(`${participant.nom} est déjà inscrit.`);
      setSearchQuery("");
      setSearchResults([]);
      return;
    }

    addMutation.mutate(
      { eventId: event.id, participantId: participant._id || participant.id },
      {
        onSuccess: () => {
          setSearchQuery("");
          setSearchResults([]);
          // Scroll to the participants list
          participantsListRef.current?.scrollIntoView({ behavior: "smooth" });
        },
        onError: (err) =>
          alert(`Erreur: ${err.response?.data?.error || err.message}`),
      }
    );
  };

  /**
   * Debounced search for users to add as participants.
   */
  const debouncedSearch = useMemo(
    () =>
      debounce(async (query) => {
      if (query.length < 2) {
        setSearchResults([]);
        setIsSearching(false);
        return;
      }
      try {
        setIsSearching(true);
        const results = await searchUsers(query);
        setSearchResults(results);
      } catch (err) {
        console.error("Erreur recherche participants:", err);
        setSearchResults([]);
      } finally {
        setIsSearching(false);
      }
    }, 400),
    []
  );

  const handleSearchChange = (e) => {
    const query = e.target.value;
    setSearchQuery(query);
    debouncedSearch(query);
  };

  const nameOf = (p) => p.nom || p.name || p.email || "Participant";

  return (
    <Modal open onClose={onClose} title="Inscrits" size="lg">
      <p className="-mt-1 mb-4 text-sm text-ink-500">{event.name} · {participants.length} inscrit{participants.length > 1 ? "s" : ""}</p>

      {/* Ajouter */}
      <div className="relative">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" />
        <Input
          value={searchQuery}
          onChange={handleSearchChange}
          placeholder="Ajouter quelqu'un (nom ou email)"
          aria-label="Rechercher un utilisateur à ajouter"
          className="pl-10"
        />
        {isSearching && <Loader2 className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-ink-400" />}
      </div>
      {searchResults.length > 0 && (
        <ul className="mt-2 divide-y divide-ink-100 rounded-xl border border-ink-100">
          {searchResults.map((u) => (
            <li key={u._id || u.id} className="flex items-center justify-between gap-3 px-3 py-2.5">
              <div className="min-w-0">
                <p className="truncate text-sm font-medium">{nameOf(u)}</p>
                <p className="truncate text-xs text-ink-500">{u.email}</p>
              </div>
              <Button type="button" disabled={addMutation.isPending} onClick={() => handleAdd(u)} variant="secondary" size="sm">
                <Plus className="h-4 w-4" /> Ajouter
              </Button>
            </li>
          ))}
        </ul>
      )}

      {/* Liste */}
      <div ref={participantsListRef} className="mt-6">
        {participants.length === 0 ? (
          <div className="flex flex-col items-center py-10 text-center text-sm text-ink-500">
            <UserX className="mb-2 h-6 w-6" /> Personne n'est encore inscrit.
          </div>
        ) : (
          <ul className="divide-y divide-ink-100">
            {participants.map((p) => {
              const id = p._id || p.id;
              return (
                <li key={id} className="flex items-center gap-3 py-3">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-ink-100 text-sm font-semibold text-ink-700">
                    {nameOf(p).charAt(0).toUpperCase()}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{nameOf(p)}</p>
                    <p className="truncate text-xs text-ink-500">{[p.email, p.profession].filter(Boolean).join(" · ")}</p>
                  </div>
                  <Button variant="ghost" size="icon"
                    type="button"
                    aria-label={`Retirer ${nameOf(p)}`}
                    className="h-9 w-9 text-ink-400 hover:bg-red-50 hover:text-red-600"
                    disabled={removeMutation.isPending}
                    onClick={() => handleRemove(id, nameOf(p))}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </Modal>
  );
};

export default ParticipantManagementModal;
