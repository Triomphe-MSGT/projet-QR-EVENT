// src/components/admin/CategoryFormModal.jsx
import React, { useState, useEffect } from "react";
import { Loader2 } from "lucide-react";
import Modal from "../../../components/ui/modal";
import IconPicker from "../../categories/IconPicker";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { t } from "@/i18n";

const CategoryFormModal = ({
  isOpen,
  onClose,
  onSubmit,
  initialData = null,
  isSubmitting,
}) => {
  const [formData, setFormData] = useState({
    name: "",
    icon: "Zap",
    description: "",
  });

  // Pré-remplit le formulaire si on est en mode édition
  useEffect(() => {
    if (isOpen && initialData) {
      setFormData({
        name: initialData.name || "",
        icon: initialData.icon || "Zap",
        description: initialData.description || "",
      });
    } else if (isOpen && !initialData) {
      // Réinitialise pour la création
      setFormData({ name: "", icon: "Zap", description: "" });
    }
  }, [isOpen, initialData]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    onSubmit(formData);
  };

  return (
    <Modal
      open={isOpen}
      onClose={onClose}
      title={initialData ? t("Modifier la catégorie") : t("Nouvelle catégorie")}
      footer={
        <Button type="submit" form="category-form" disabled={isSubmitting} size="lg" className="w-full">
          {isSubmitting ? <Loader2 className="h-5 w-5 animate-spin" /> : t("Enregistrer")}
        </Button>
      }
    >
      <form id="category-form" onSubmit={handleSubmit} className="space-y-4">
        <div>
          <Label htmlFor="cf-name">{t("Nom")}</Label>
          <Input id="cf-name" name="name" value={formData.name} onChange={handleChange} required />
        </div>
        <div>
          <p className="label">{t("Icône")}</p>
          <IconPicker value={formData.icon} onChange={(icon) => setFormData((prev) => ({ ...prev, icon }))} />
        </div>
        <div>
          <Label htmlFor="cf-desc">{t("Description")}</Label>
          <Textarea id="cf-desc" name="description" rows={3} value={formData.description} onChange={handleChange} />
        </div>
      </form>
    </Modal>
  );
};

export default CategoryFormModal;
