import React, { useState, useMemo, useRef } from "react";
import { searchUsers } from "../../../services/adminService";
import { Loader2, Plus, Search } from "lucide-react";
import AttendeeList from "./AttendeeList";
import Modal from "../../../components/ui/modal";
import { debounce } from "lodash";
import {
  useAddParticipant,
  useRemoveParticipant,
} from "../../../hooks/useEvents";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { getEventId } from "@/features/events/utils/eventFormat";
import { t } from "@/i18n";

const ParticipantManagementModal = ({ event, onClose }) => {
  // Les événements du tableau de bord arrivent bruts (_id) ; ailleurs, sérialisés (id).
  const eventId = getEventId(event);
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
    if (window.confirm(t("Retirer \"{0}\" de cet événement ?", participantName))) {
      removeMutation.mutate(
        { eventId, participantId },
        {
          onError: (err) =>
            alert(t("Erreur: {0}", err.response?.data?.error || err.message)),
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
      alert(t("{0} est déjà inscrit.", participant.nom));
      setSearchQuery("");
      setSearchResults([]);
      return;
    }

    addMutation.mutate(
      { eventId, participantId: participant._id || participant.id },
      {
        onSuccess: () => {
          setSearchQuery("");
          setSearchResults([]);
          // Scroll to the participants list
          participantsListRef.current?.scrollIntoView({ behavior: "smooth" });
        },
        onError: (err) =>
          alert(t("Erreur: {0}", err.response?.data?.error || err.message)),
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

  const nameOf = (p) => p.nom || p.name || t("Participant");

  return (
    <Modal open onClose={onClose} title={t("Inscrits")} size="lg">
      <p className="-mt-1 mb-4 text-sm text-ink-500">{event.name} · {participants.length} inscrit{participants.length > 1 ? "s" : ""}</p>

      {/* Ajouter */}
      <div className="relative">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" />
        <Input
          value={searchQuery}
          onChange={handleSearchChange}
          placeholder={t("Ajouter quelqu'un (nom ou email)")}
          aria-label={t("Rechercher un utilisateur à ajouter")}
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
              </div>
              <Button type="button" disabled={addMutation.isPending} onClick={() => handleAdd(u)} variant="secondary" size="sm">
                <Plus className="h-4 w-4" />{" "}{t("Ajouter")}
              </Button>
            </li>
          ))}
        </ul>
      )}

      {/* Liste des inscrits (photo, nom, état de l'entrée) */}
      <div ref={participantsListRef} className="mt-6">
        <AttendeeList eventId={eventId} onRemove={handleRemove} removing={removeMutation.isPending} />
      </div>
    </Modal>
  );
};

export default ParticipantManagementModal;
