import { describe, test, expect } from "vitest";
import { optimizedMediaUrl } from "./mediaUrl";

const CLOUD = "https://res.cloudinary.com/demo/image/upload/v1700000000/qrevent/affiche.jpg";

describe("optimizedMediaUrl", () => {
  test("une image Cloudinary est servie allégée (format et qualité automatiques, largeur limitée)", () => {
    expect(optimizedMediaUrl(CLOUD, 600)).toBe("https://res.cloudinary.com/demo/image/upload/f_auto,q_auto,w_600/v1700000000/qrevent/affiche.jpg");
  });
  test("une image déjà transformée n'est pas modifiée", () => {
    const url = "https://res.cloudinary.com/demo/image/upload/w_300,c_fill/v1/x.jpg";
    expect(optimizedMediaUrl(url)).toBe(url);
  });
  test("une autre adresse ou un fichier du serveur reste inchangé", () => {
    expect(optimizedMediaUrl("https://exemple.com/a.jpg")).toBe("https://exemple.com/a.jpg");
    expect(optimizedMediaUrl("uploads/a.jpg")).toMatch(/\/uploads\/a\.jpg$/);
  });
  test("sans image : rien", () => {
    expect(optimizedMediaUrl("")).toBeNull();
    expect(optimizedMediaUrl(undefined)).toBeNull();
  });
});
