import React, { useState } from "react";
import {
  useCategories,
  useCreateCategory,
  useUpdateCategory,
  useDeleteCategory,
} from "../../../hooks/useCategories";
import { Plus } from "lucide-react";
import AdminRow, { AdminHeader } from "./AdminRow";
import CategoryIcon from "../../categories/CategoryIcon";
import { Loading } from "../../../components/ui/States";
import CategoryFormModal from "./CategoryFormModal";
import { Button } from "@/components/ui/button";

const CategoryManagement = () => {
  const { data: categories = [], isLoading } = useCategories();
  const createCatMutation = useCreateCategory();
  const updateCatMutation = useUpdateCategory();
  const deleteCatMutation = useDeleteCategory();

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [categoryToEdit, setCategoryToEdit] = useState(null);

  const handleDelete = (catId, catName) => {
    if (window.confirm(`Supprimer la catégorie "${catName}" ?`)) {
      deleteCatMutation.mutate(catId);
    }
  };

  const handleEdit = (cat) => {
    setCategoryToEdit(cat);
    setIsModalOpen(true);
  };

  const handleCreate = () => {
    setCategoryToEdit(null);
    setIsModalOpen(true);
  };

  const handleFormSubmit = (formData) => {
    const mutation = categoryToEdit ? updateCatMutation : createCatMutation;
    const actionData = categoryToEdit ? { id: categoryToEdit.id, categoryData: formData } : formData;

    mutation.mutate(actionData, {
      onSuccess: () => setIsModalOpen(false),
      onError: (err) => alert(`Erreur: ${err.response?.data?.error || err.message}`),
    });
  };

  if (isLoading) return <Loading />;

  return (
    <div>
      <AdminHeader
        title="Catégories"
        count={`${categories.length} catégories`}
        action={<Button type="button" onClick={handleCreate} size="sm"><Plus className="h-4 w-4" /> Ajouter</Button>}
      />
      <ul className="divide-y divide-ink-100">
        {categories.map((cat) => (
          <AdminRow
            key={cat.id || cat._id}
            leading={<span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-accent text-coral"><CategoryIcon category={cat} className="h-5 w-5" /></span>}
            title={cat.name}
            subtitle={cat.description || `${cat.eventsCount ?? cat.events?.length ?? 0} événement(s)`}
            onEdit={() => handleEdit(cat)}
            onDelete={() => handleDelete(cat.id || cat._id, cat.name)}
            deleting={deleteCatMutation.isPending}
          />
        ))}
      </ul>
      {isModalOpen && (
        <CategoryFormModal
          isOpen={isModalOpen}
          onClose={() => setIsModalOpen(false)}
          onSubmit={handleFormSubmit}
          initialData={categoryToEdit}
          isSubmitting={createCatMutation.isPending || updateCatMutation.isPending}
        />
      )}
    </div>
  );
};

export default CategoryManagement;
