/** Chiffre clé du tableau de bord. */
export const StatCard = ({ title, value, icon: Icon, hint, highlight = false }) => (
  <div className={`relative overflow-hidden rounded-3xl p-4 sm:p-5 ${highlight ? "bg-sunset text-white shadow-glow" : "card"}`}>
    <div className="flex items-center justify-between">
      <p className={`text-sm ${highlight ? "text-white/85" : "text-ink-500"}`}>{title}</p>
      {Icon && (
        <span className={`flex h-8 w-8 items-center justify-center rounded-xl ${highlight ? "bg-white/20" : "bg-orange-50 text-coral"}`}>
          <Icon className="h-4 w-4" />
        </span>
      )}
    </div>
    <p className={`mt-3 font-display text-3xl font-extrabold sm:text-4xl ${highlight ? "text-white" : "text-ink-950"}`}>{value}</p>
    {hint && <p className={`mt-0.5 text-xs ${highlight ? "text-white/80" : "text-ink-500"}`}>{hint}</p>}
  </div>
);

export default StatCard;
