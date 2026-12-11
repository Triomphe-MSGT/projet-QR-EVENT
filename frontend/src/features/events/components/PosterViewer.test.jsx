import { describe, test, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import PosterViewer from "./PosterViewer";

describe("PosterViewer", () => {
  test("affiche l'image entière et se ferme (croix ou toucher sur l'image)", () => {
    const onOpenChange = vi.fn();
    render(<PosterViewer open onOpenChange={onOpenChange} src="https://x.cm/a.jpg" title="Gala" />);
    const img = screen.getByAltText("Affiche : Gala");
    expect(img).toHaveAttribute("src", "https://x.cm/a.jpg");
    expect(img.className).toContain("object-contain");
    fireEvent.click(screen.getByRole("button", { name: "Fermer" }));
    fireEvent.click(img);
    expect(onOpenChange).toHaveBeenCalledTimes(2);
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  test("fermée : rien à l'écran ; image cassée : message", () => {
    const { rerender } = render(<PosterViewer open={false} onOpenChange={() => {}} src="a.jpg" title="Gala" />);
    expect(screen.queryByAltText("Affiche : Gala")).toBeNull();
    rerender(<PosterViewer open onOpenChange={() => {}} src="a.jpg" title="Gala" />);
    fireEvent.error(screen.getByAltText("Affiche : Gala"));
    expect(screen.getByText("L'affiche n'a pas pu être chargée.")).toBeInTheDocument();
  });
});
