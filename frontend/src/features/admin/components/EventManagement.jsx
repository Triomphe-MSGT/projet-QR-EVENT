import React from "react";
import { useEvents, useDeleteEvent } from "../../../hooks/useEvents";
import { useNavigate } from "react-router-dom";
import AdminRow, { AdminHeader } from "./AdminRow";
import EventCover from "../../../components/ui/EventCover";
import DeleteAllEvents from "../../events/components/DeleteAllEvents";
import { organizerLabel } from "../../events/utils/relayContact";
import { eventPath } from "../../events/utils/eventFormat";
import { Loading } from "../../../components/ui/States";

const EventManagement = () => {
  const { data: events = [], isLoading } = useEvents();
  const deleteEventMutation = useDeleteEvent();
  const navigate = useNavigate();

  const handleDelete = (eventId, eventName) => {
    if (window.confirm(`Supprimer l'événement "${eventName}" ?`)) {
      deleteEventMutation.mutate(eventId);
    }
  };

  const handleEdit = (eventId) => navigate(`/createevent?edit=${eventId}`);

  if (isLoading) return <Loading />;

  const formatDate = (d) => (d ? new Date(d).toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "numeric" }) : "–");
  return (
    <div>
      <AdminHeader title="Événements" count={`${events.length} événements publics à venir`} action={<DeleteAllEvents scope="all" />} />
      <ul className="divide-y divide-ink-100">
        {events.map((event) => {
          const id = event._id || event.id;
          return (
            <AdminRow
              key={id}
              leading={<button type="button" onClick={() => navigate(eventPath(event))} aria-label={`Voir ${event.name}`}><EventCover event={event} className="h-12 w-12 rounded-xl" /></button>}
              title={event.name}
              subtitle={`${formatDate(event.startDate)} · ${event.city || "En ligne"} · ${organizerLabel(event)}`}
              meta={<span className="text-xs text-ink-500">{event.participantsCount ?? event.participants?.length ?? 0} inscrits</span>}
              onEdit={() => handleEdit(id)}
              onDelete={() => handleDelete(id, event.name)}
              deleting={deleteEventMutation.isPending}
            />
          );
        })}
      </ul>
    </div>
  );
};

export default EventManagement;
