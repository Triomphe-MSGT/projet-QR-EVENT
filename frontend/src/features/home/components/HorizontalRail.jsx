/** Carrousel horizontal à défilement aimanté (mobile), grille sur ordinateur. */
const HorizontalRail = ({ children, columns = 3 }) => (
  <div
    className={`no-scrollbar -mx-4 flex snap-x snap-mandatory scroll-px-4 gap-4 overflow-x-auto px-4 pb-2 sm:mx-0 sm:grid sm:overflow-visible sm:px-0 ${
      columns === 4 ? "sm:grid-cols-2 lg:grid-cols-4" : "sm:grid-cols-2 lg:grid-cols-3"
    }`}
  >
    {children}
  </div>
);

export const RailItem = ({ children, wide = false }) => (
  <div className={`${wide ? "w-[84%]" : "w-[72%]"} shrink-0 snap-start sm:w-auto`}>{children}</div>
);

export default HorizontalRail;
