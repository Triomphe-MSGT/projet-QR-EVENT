/** Carrousel horizontal à défilement aimanté (mobile), grille sur ordinateur. */
const HorizontalRail = ({ children, columns = 3 }) => (
  <div
    className={`no-scrollbar -mx-4 flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto sm:gap-4 px-4 pb-2 sm:mx-0 sm:grid sm:overflow-visible sm:px-0 ${
      columns === 4 ? "sm:grid-cols-2 lg:grid-cols-4" : "sm:grid-cols-2 lg:grid-cols-3"
    }`}
  >
    {children}
  </div>
);

export const RailItem = ({ children, wide = false }) => (
  <div className={`${wide ? "w-[80%]" : "w-[46%]"} shrink-0 snap-start sm:w-auto`}>{children}</div>
);

export default HorizontalRail;
