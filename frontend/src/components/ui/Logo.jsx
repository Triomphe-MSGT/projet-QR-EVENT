import { useId } from "react";

/**
 * Logo QR-Event : un « Q » formé d'un repère de QR code, sur un dégradé orange → corail.
 * Le même dessin est utilisé pour le favicon (public/logo.svg).
 */
export const LogoMark = ({ size = 32, className = "" }) => {
  const id = useId();
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={id} x1="6" y1="4" x2="60" y2="62" gradientUnits="userSpaceOnUse">
          <stop stopColor="#FF8A1F" />
          <stop offset=".55" stopColor="#FF4D3D" />
          <stop offset="1" stopColor="#E6246E" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="18" fill={`url(#${id})`} />
      <rect x="14" y="14" width="30" height="30" rx="10" stroke="#fff" strokeWidth="6" />
      <rect x="24" y="24" width="10" height="10" rx="3" fill="#fff" />
      <path d="M34 34 L48 48" stroke="#fff" strokeWidth="6.5" strokeLinecap="round" />
      <rect x="44" y="12" width="7" height="7" rx="2" fill="#fff" fillOpacity=".85" />
    </svg>
  );
};

/** Logo complet : symbole + nom « qrevent ». */
const Logo = ({ size = 32, light = false, className = "" }) => (
  <span className={`inline-flex items-center gap-2 ${className}`}>
    <LogoMark size={size} />
    <span className={`font-display text-[1.35rem] font-extrabold leading-none tracking-tight ${light ? "text-white" : "text-ink-950"}`}>
      qr<span className="text-gradient">event</span>
    </span>
  </span>
);

export default Logo;
