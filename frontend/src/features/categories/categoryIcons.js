/**
 * Icônes des catégories (Lucide, la bibliothèque d'icônes de shadcn/ui).
 * Le backend enregistre le nom de l'icône dans le champ « icon » de la catégorie.
 */
import {
  Briefcase, Camera, Code, Coffee, Cpu, Dumbbell, Film, Gamepad2, GraduationCap, Heart, Languages,
  Mic2, Music, Palette, PartyPopper, Plane, ShoppingBag, Sparkles, Trophy, Users, Utensils, Zap,
} from "lucide-react";

export const CATEGORY_ICONS = {
  Music: { icon: Music, label: "Musique" },
  Mic2: { icon: Mic2, label: "Spectacle" },
  PartyPopper: { icon: PartyPopper, label: "Fête" },
  Palette: { icon: Palette, label: "Art" },
  Film: { icon: Film, label: "Cinéma" },
  Camera: { icon: Camera, label: "Photo" },
  Cpu: { icon: Cpu, label: "Technologie" },
  Code: { icon: Code, label: "Code" },
  Briefcase: { icon: Briefcase, label: "Business" },
  GraduationCap: { icon: GraduationCap, label: "Formation" },
  Languages: { icon: Languages, label: "Langues" },
  Users: { icon: Users, label: "Rencontre" },
  Trophy: { icon: Trophy, label: "Compétition" },
  Dumbbell: { icon: Dumbbell, label: "Sport" },
  Gamepad2: { icon: Gamepad2, label: "Jeux" },
  Utensils: { icon: Utensils, label: "Gastronomie" },
  Coffee: { icon: Coffee, label: "Café" },
  Plane: { icon: Plane, label: "Voyage" },
  ShoppingBag: { icon: ShoppingBag, label: "Shopping" },
  Heart: { icon: Heart, label: "Solidarité" },
  Zap: { icon: Zap, label: "Autre" },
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
