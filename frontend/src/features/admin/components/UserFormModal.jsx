// src/components/admin/UserFormModal.jsx
import React, { useState, useEffect } from "react";
import { Loader2 } from "lucide-react";
import Modal from "../../../components/ui/modal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import OptionSelect from "@/components/forms/OptionSelect";
import { t } from "@/i18n";

// Constantes sorties du composant : elles ne sont plus recréées à chaque rendu
const ROLES = ["Participant", "Organisateur", "Administrateur"];
const SEXES = ["Homme", "Femme", "Autre"];

const UserFormModal = ({
  isOpen,
  onClose,
  onSubmit,
  initialData = null,
  isSubmitting,
}) => {
  // Rôles possibles (correspondant à votre backend)

  const [formData, setFormData] = useState({
    nom: "",
    email: "",
    role: ROLES[0], // Défaut: Participant
    sexe: SEXES[0], // Défaut: Homme
    profession: "",
    phone: "",
    // Note: Le mot de passe n'est géré qu'à la création initiale (hors modale admin pour simplifier)
    // Note: L'image n'est pas gérée dans ce formulaire simple
  });

  // Pré-remplit le formulaire si on est en mode édition
  useEffect(() => {
    if (isOpen && initialData) {
      setFormData({
        nom: initialData.nom || "",
        email: initialData.email || "",
        role: ROLES.includes(initialData.role) ? initialData.role : ROLES[0],
        sexe: SEXES.includes(initialData.sexe) ? initialData.sexe : SEXES[0],
        profession: initialData.profession || "",
        phone: initialData.phone || "",
      });
    } else if (isOpen && !initialData) {
      // Réinitialise pour la création
      setFormData({
        nom: "",
        email: "",
        role: ROLES[0],
        sexe: SEXES[0],
        profession: "",
        phone: "",
      });
    }
  }, [isOpen, initialData]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    onSubmit(formData); // Envoie les données au composant parent (AdminDashboard)
  };

  const input = (name, label, type = "text") => (
    <div>
      <Label htmlFor={`uf-${name}`}>{label}</Label>
      <Input id={`uf-${name}`} name={name} type={type} value={formData[name]} onChange={handleChange} required={name === "nom" || name === "email"} />
    </div>
  );
  const select = (name, label, options) => (
    <div>
      <Label htmlFor={`uf-${name}`}>{label}</Label>
      <OptionSelect id={`uf-${name}`} value={formData[name]} options={options} onChange={(value) => setFormData((prev) => ({ ...prev, [name]: value }))} />
    </div>
  );

  return (
    <Modal
      open={isOpen}
      onClose={onClose}
      title={initialData ? t("Modifier l'utilisateur") : t("Nouvel utilisateur")}
      footer={
        <Button type="submit" form="user-form" disabled={isSubmitting} size="lg" className="w-full">
          {isSubmitting ? <Loader2 className="h-5 w-5 animate-spin" /> : t("Enregistrer")}
        </Button>
      }
    >
      <form id="user-form" onSubmit={handleSubmit} className="space-y-4">
        {input("nom", t("Nom complet"))}
        {input("email", t("Email"), "email")}
        <div className="grid grid-cols-2 gap-3">
          {select("role", t("Rôle"), ROLES)}
          {select("sexe", t("Sexe"), SEXES)}
        </div>
        <div className="grid grid-cols-2 gap-3">
          {input("profession", t("Métier"))}
          {input("phone", t("Téléphone"), "tel")}
        </div>
      </form>
    </Modal>
  );
};

export default UserFormModal;
