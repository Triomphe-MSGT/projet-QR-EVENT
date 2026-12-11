import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { t } from "@/i18n";

const ArrowButton = ({ direction, onClick, disabled }) => {
  const Icon = direction === "left" ? ChevronLeft : ChevronRight;
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={direction === "left" ? t("Événement précédent") : t("Événement suivant")}
      className={`absolute top-1/2 z-10 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-surface/95 text-ink-950 shadow-lift transition active:scale-95 disabled:pointer-events-none disabled:opacity-0 sm:hidden ${
        direction === "left" ? "left-1" : "right-1"
      }`}
    >
      <Icon className="h-5 w-5" />
    </button>
  );
};

/**
 * Carrousel horizontal à défilement aimanté (mobile), grille sur ordinateur.
 * `arrows` : flèches gauche / droite sur téléphone (masquées en bout de liste).
 */
const HorizontalRail = ({ children, columns = 3, arrows = false }) => {
  const trackRef = useRef(null);
  const [edges, setEdges] = useState({ start: true, end: false });

  const updateEdges = () => {
    const el = trackRef.current;
    if (!el) return;
    setEdges({ start: el.scrollLeft <= 4, end: el.scrollLeft + el.clientWidth >= el.scrollWidth - 4 });
  };

  useEffect(updateEdges, [children]);

  const scrollByItem = (direction) => {
    const el = trackRef.current;
    const item = el?.firstElementChild;
    if (!el || !item) return;
    el.scrollBy({ left: direction * (item.getBoundingClientRect().width + 12), behavior: "smooth" });
  };

  return (
    <div className="relative">
      <div
        ref={trackRef}
        onScroll={arrows ? updateEdges : undefined}
        className={`no-scrollbar -mx-4 flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto px-4 pb-2 sm:mx-0 sm:grid sm:gap-4 sm:overflow-visible sm:px-0 ${
          columns === 4 ? "sm:grid-cols-2 lg:grid-cols-4" : "sm:grid-cols-2 lg:grid-cols-3"
        }`}
      >
        {children}
      </div>
      {arrows && (
        <>
          <ArrowButton direction="left" onClick={() => scrollByItem(-1)} disabled={edges.start} />
          <ArrowButton direction="right" onClick={() => scrollByItem(1)} disabled={edges.end} />
        </>
      )}
    </div>
  );
};

export const RailItem = ({ children, wide = false }) => (
  <div className={`${wide ? "w-[80%]" : "w-[46%]"} shrink-0 snap-start sm:w-auto`}>{children}</div>
);

export default HorizontalRail;
