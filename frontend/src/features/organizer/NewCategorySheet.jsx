import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import Modal from "@/components/ui/modal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import IconPicker from "@/features/categories/IconPicker";
import CategoryIcon from "@/features/categories/CategoryIcon";
import { checkSimilarity, createCategory } from "@/services/categoryService";
import { t } from "@/i18n";

/** Création d'une catégorie, avec avertissement si une catégorie proche existe déjà. */
const NewCategorySheet = ({ open, onClose, onCreated, onPick }) => {
  const queryClient = useQueryClient();
  const [name, setName] = useState("");
  const [icon, setIcon] = useState("Zap");
  const [similar, setSimilar] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const close = () => {
    setSimilar([]);
    setError("");
    onClose();
  };

  const save = async (force = false) => {
    if (!name.trim()) return;
    setLoading(true);
    setError("");
    try {
      if (!force) {
        const found = await checkSimilarity(name);
        if (found?.length) {
          setSimilar(found);
          return;
        }
      }
      const created = await createCategory({ name: name.trim(), icon });
      await queryClient.invalidateQueries({ queryKey: ["categories"] });
      onCreated(created.id || created._id);
      setName("");
      close();
    } catch (err) {
      setError(err.response?.data?.error || t("Impossible de créer la catégorie."));
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={close}
      title={t("Nouvelle catégorie")}
      footer={
        <Button className="w-full" disabled={!name.trim() || loading} onClick={() => save(similar.length > 0)}>
          {loading ? <Loader2 className="animate-spin" /> : similar.length ? t("Créer quand même") : t("Créer la catégorie")}
        </Button>
      }
    >
      <div className="space-y-5">
        <div className="space-y-2">
          <Label htmlFor="cat-name">{t("Nom")}</Label>
          <Input id="cat-name" value={name} onChange={(e) => { setName(e.target.value); setSimilar([]); }} placeholder={t("Ex. Gastronomie")} maxLength={40} />
        </div>
        <div className="space-y-2">
          <Label>{t("Icône")}</Label>
          <IconPicker value={icon} onChange={setIcon} />
        </div>
        {similar.length > 0 && (
          <div className="rounded-2xl bg-amber-50 p-4 text-sm text-amber-900">
            <p className="font-medium">{t("Une catégorie proche existe déjà. Voulez-vous l'utiliser ?")}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              {similar.map((c) => (
                <Button key={c.id || c._id} type="button" variant="outline" size="sm" onClick={() => { onPick(c.id || c._id); close(); }}>
                  <CategoryIcon category={c} /> {c.name}
                </Button>
              ))}
            </div>
          </div>
        )}
        {error && <p className="rounded-2xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      </div>
    </Modal>
  );
};

export default NewCategorySheet;
