/**
 * Icônes des catégories (Lucide, la bibliothèque d'icônes de shadcn/ui).
 * Le backend enregistre le nom de l'icône dans le champ « icon » de la catégorie.
 */
import {
  Briefcase, Camera, Code, Coffee, Cpu, Dumbbell, Film, Gamepad2, GraduationCap, Heart, Languages,
  Mic2, Music, Palette, PartyPopper, Plane, ShoppingBag, Sparkles, Trophy, Users, Utensils, Zap,
} from "lucide-react";
import { t } from "@/i18n";

export const CATEGORY_ICONS = {
  Music: { icon: Music, label: t("Musique") },
  Mic2: { icon: Mic2, label: t("Spectacle") },
  PartyPopper: { icon: PartyPopper, label: t("Fête") },
  Palette: { icon: Palette, label: t("Art") },
  Film: { icon: Film, label: t("Cinéma") },
  Camera: { icon: Camera, label: t("Photo") },
  Cpu: { icon: Cpu, label: t("Technologie") },
  Code: { icon: Code, label: t("Code") },
  Briefcase: { icon: Briefcase, label: t("Business") },
  GraduationCap: { icon: GraduationCap, label: t("Formation") },
  Languages: { icon: Languages, label: t("Langues") },
  Users: { icon: Users, label: t("Rencontre") },
  Trophy: { icon: Trophy, label: t("Compétition") },
  Dumbbell: { icon: Dumbbell, label: t("Sport") },
  Gamepad2: { icon: Gamepad2, label: t("Jeux") },
  Utensils: { icon: Utensils, label: t("Gastronomie") },
  Coffee: { icon: Coffee, label: t("Café") },
  Plane: { icon: Plane, label: t("Voyage") },
  ShoppingBag: { icon: ShoppingBag, label: t("Shopping") },
  Heart: { icon: Heart, label: t("Solidarité") },
  Zap: { icon: Zap, label: t("Autre") },
};

/** Quand le champ « icon » manque (anciennes données), on devine d'après le nom. */
const BY_KEYWORD = [
  [/musi|concert|son/i, "Music"],
  [/cult|th[ée]{2}tre|expo|art/i, "Palette"],
  [/tech|num[ée]rique|informatique|ia\b|dev/i, "Cpu"],
  [/business|affaire|entreprise|emploi|salon/i, "Briefcase"],
  [/sport|foot|match|tournoi/i, "Trophy"],
  [/cuisine|gastro|food|resto/i, "Utensils"],
  [/cin[ée]ma|film/i, "Film"],
  [/formation|conf[ée]rence|atelier|[ée]ducation/i, "GraduationCap"],
  [/f[êe]te|soir[ée]e|party/i, "PartyPopper"],
];

export const getCategoryIconName = (category) => {
  if (!category) return "Sparkles";
  if (category.icon && CATEGORY_ICONS[category.icon]) return category.icon;
  const match = BY_KEYWORD.find(([re]) => re.test(category.name || ""));
  return match ? match[1] : "Sparkles";
};

export const getCategoryIcon = (category) => CATEGORY_ICONS[getCategoryIconName(category)]?.icon || Sparkles;
