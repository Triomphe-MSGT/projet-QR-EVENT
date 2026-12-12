import { useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ChevronRight } from "lucide-react";
import { LogoMark } from "../../components/ui/Logo";
import { Button } from "@/components/ui/button";
import { SLIDES } from "./slides";
import { markOnboardingSeen } from "./storage";
import { t } from "@/i18n";

/**
 * Présentation de l'application (premier lancement) : écrans plein écran avec de vraies
 * photos, à faire défiler du doigt ou avec « Suivant », puis connexion / inscription.
 * Sans photo (fichier absent), l'écran garde le fond dégradé de la marque.
 */
const OnboardingPage = () => {
  const navigate = useNavigate();
  const trackRef = useRef(null);
  const [index, setIndex] = useState(0);
  const last = index === SLIDES.length - 1;

  const goTo = (i) => {
    const track = trackRef.current;
    if (track) track.scrollTo({ left: i * track.clientWidth, behavior: "smooth" });
    setIndex(i);
  };

  const finish = () => {
    markOnboardingSeen();
    navigate("/login", { replace: true });
  };

  const onScroll = () => {
    const track = trackRef.current;
    if (track) setIndex(Math.round(track.scrollLeft / track.clientWidth));
  };

  return (
    <main className="fixed inset-0 bg-[#1a0f0c] text-white">
      <div
        ref={trackRef}
        onScroll={onScroll}
        className="no-scrollbar absolute inset-0 flex snap-x snap-mandatory overflow-x-auto"
        aria-roledescription="carrousel"
        aria-label={t("Présentation de QR-Event")}
      >
        {SLIDES.map(({ icon: Icon, photo, title, text }, i) => (
          <section
            key={title}
            className="relative flex w-full shrink-0 snap-center flex-col justify-end bg-sunset"
            aria-roledescription="diapositive"
            aria-label={`${i + 1} sur ${SLIDES.length}`}
            aria-hidden={i !== index}
          >
            {photo && (
              <img
                src={photo}
                alt=""
                loading={i === 0 ? "eager" : "lazy"}
                decoding="async"
                draggable={false}
                onError={(e) => { e.currentTarget.style.display = "none"; }}
                className="absolute inset-0 h-full w-full object-cover"
              />
            )}
            {/* Voile sombre : le texte reste lisible sur n'importe quelle photo */}
            <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/35 to-black/10" aria-hidden="true" />
            <div className="relative px-7 text-left" style={{ paddingBottom: "calc(11.5rem + var(--sab))" }}>
              <span className="mb-5 flex h-12 w-12 items-center justify-center rounded-2xl bg-sunset shadow-glow">
                <Icon className="h-6 w-6" strokeWidth={1.9} />
              </span>
              <h1 className="max-w-sm font-display text-[30px] font-extrabold leading-[1.1]">{title}</h1>
              <p className="mt-3 max-w-sm text-[16px] leading-relaxed text-white/80">{text}</p>
            </div>
          </section>
        ))}
      </div>

      <header className="absolute inset-x-0 top-0 flex h-14 items-center justify-between px-5" style={{ marginTop: "var(--sat)" }}>
        <LogoMark size={32} />
        {!last && (
          <button type="button" onClick={finish} className="rounded-full bg-black/30 px-3.5 py-1.5 text-sm font-semibold text-white backdrop-blur-sm active:scale-95">
            {t("Passer")}
          </button>
        )}
      </header>

      <footer className="absolute inset-x-0 bottom-0 px-6 pt-2" style={{ paddingBottom: "calc(1.5rem + var(--sab))" }}>
        <div className="mb-6 flex justify-center gap-2" aria-hidden="true">
          {SLIDES.map((s, i) => (
            <span key={s.title} className={`h-2 rounded-full transition-all ${i === index ? "w-6 bg-white" : "w-2 bg-white/40"}`} />
          ))}
        </div>
        {last ? (
          <Button size="lg" className="w-full" onClick={finish}>{t("Commencer")}</Button>
        ) : (
          <Button size="lg" className="w-full" onClick={() => goTo(index + 1)}>
            {t("Suivant")}{" "}<ChevronRight className="h-4 w-4" />
          </Button>
        )}
      </footer>
    </main>
  );
};

export default OnboardingPage;
