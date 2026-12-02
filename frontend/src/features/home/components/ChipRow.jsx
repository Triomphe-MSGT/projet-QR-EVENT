/** Rangée de pastilles défilante horizontalement (catégories, périodes). */
const ChipRow = ({ items, activeKey, onSelect, label }) => (
  <div role="group" aria-label={label} className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:px-0">
    {items.map((item) => (
      <button
        key={item.key}
        type="button"
        aria-pressed={activeKey === item.key}
        onClick={() => onSelect(item.key)}
        className={`chip ${activeKey === item.key ? "chip-active" : ""}`}
      >
        {item.icon && <item.icon className="h-4 w-4" aria-hidden="true" />}
        {item.label}
      </button>
    ))}
  </div>
);

export default ChipRow;
