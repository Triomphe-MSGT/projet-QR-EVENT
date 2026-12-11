import React, { useState } from "react";
import {
  useAllUsers,
  useDeleteUser,
  useCreateUser,
  useUpdateUser,
} from "../../../hooks/useAdmin";
import { Plus } from "lucide-react";
import AdminRow, { AdminHeader } from "./AdminRow";
import { Loading } from "../../../components/ui/States";
import UserFormModal from "./UserFormModal";
import { Button } from "@/components/ui/button";
import { t } from "@/i18n";

const UserManagement = () => {
  const { data: users = [], isLoading } = useAllUsers();
  const deleteUserMutation = useDeleteUser();
  const createUserMutation = useCreateUser();
  const updateUserMutation = useUpdateUser();

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [userToEdit, setUserToEdit] = useState(null);

  const handleDelete = (userId, userName) => {
    if (window.confirm(t("Supprimer l'utilisateur \"{0}\" ?", userName))) {
      deleteUserMutation.mutate(userId);
    }
  };

  const handleEdit = (user) => {
    setUserToEdit(user);
    setIsModalOpen(true);
  };
  
  const handleCreate = () => {
    setUserToEdit(null);
    setIsModalOpen(true);
  };

  const handleFormSubmit = (formData) => {
    const mutation = userToEdit ? updateUserMutation : createUserMutation;
    const actionData = userToEdit
      ? { id: userToEdit._id || userToEdit.id, userData: formData }
      : formData;

    mutation.mutate(actionData, {
      onSuccess: () => setIsModalOpen(false),
      onError: (err) => alert(t("Erreur: {0}", err.response?.data?.error || err.message)),
    });
  };

  if (isLoading) return <Loading />;

  const ROLE_STYLE = { Administrateur: "bg-red-50 text-red-700", Organisateur: "bg-orange-50 text-orange-700", Participant: "bg-ink-100 text-ink-700" };
  return (
    <div>
      <AdminHeader
        title={t("Utilisateurs")}
        count={`${users.length} comptes`}
        action={<Button type="button" onClick={handleCreate} size="sm"><Plus className="h-4 w-4" />{" "}{t("Ajouter")}</Button>}
      />
      <ul className="divide-y divide-ink-100">
        {users.map((user) => (
          <AdminRow
            key={user._id || user.id}
            leading={<span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-ink-100 text-sm font-semibold text-ink-700">{user.nom?.charAt(0).toUpperCase()}</span>}
            title={user.nom}
            subtitle={[user.email, user.profession].filter(Boolean).join(" · ")}
            meta={<span className={`badge ${ROLE_STYLE[user.role] || ROLE_STYLE.Participant}`}>{user.role}</span>}
            onEdit={() => handleEdit(user)}
            onDelete={() => handleDelete(user._id || user.id, user.nom)}
            deleting={deleteUserMutation.isPending}
          />
        ))}
      </ul>
      {isModalOpen && (
        <UserFormModal
          isOpen={isModalOpen}
          onClose={() => setIsModalOpen(false)}
          onSubmit={handleFormSubmit}
          initialData={userToEdit}
          isSubmitting={createUserMutation.isPending || updateUserMutation.isPending}
        />
      )}
    </div>
  );
};

export default UserManagement;
