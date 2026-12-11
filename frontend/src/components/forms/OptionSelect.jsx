import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { t } from "@/i18n";

const GENDERS = ["Homme", "Femme", "Autre"];

/** Liste déroulante shadcn/ui pour une liste simple d'options (chaînes). */
const OptionSelect = ({ id, value, onChange, options = GENDERS, placeholder = t("Choisir"), invalid = false }) => (
  <Select value={value || ""} onValueChange={onChange}>
    <SelectTrigger id={id} aria-invalid={invalid}>
      <SelectValue placeholder={placeholder} />
    </SelectTrigger>
    <SelectContent>
      {options.map((o) => (
        <SelectItem key={o} value={o}>{t(o)}</SelectItem>
      ))}
    </SelectContent>
  </Select>
);

export default OptionSelect;
