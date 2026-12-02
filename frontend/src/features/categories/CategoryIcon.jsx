import { getCategoryIcon } from "./categoryIcons";

/** Icône d'une catégorie (Lucide), à partir de son champ « icon » ou de son nom. */
const CategoryIcon = ({ category, className = "h-4 w-4", strokeWidth = 2 }) => {
  const Icon = getCategoryIcon(category);
  return <Icon className={className} strokeWidth={strokeWidth} aria-hidden="true" />;
};

export default CategoryIcon;
