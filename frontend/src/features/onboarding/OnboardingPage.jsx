import { useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ChevronRight } from "lucide-react";
import { LogoMark } from "../../components/ui/Logo";
import { Button } from "@/components/ui/button";
import { SLIDES } from "./slides";
import { markOnboardingSeen } from "./storage";
import { t } from "@/i18n";

/**
 * Présentation de l'application (premier lancement) : écrans à faire défiler
 * du doigt ou avec « Suivant », puis connexion / inscription.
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
    <main
      className="fixed inset-0 flex flex-col bg-surface text-ink-950"
      style={{ paddingTop: "var(--sat)", paddingBottom: "var(--sab)" }}
    >
      <header className="flex h-14 items-center justify-between px-5">
        <LogoMark size={30} />
        {!last && (
          <button type="button" onClick={finish} className="rounded-full px-3 py-1.5 text-sm font-semibold text-ink-500 hover:bg-ink-100">
            {t("Passer")}
          </button>
        )}
      </header>

      <div
        ref={trackRef}
        onScroll={onScroll}
        className="no-scrollbar flex flex-1 snap-x snap-mandatory overflow-x-auto"
        aria-roledescription="carrousel"
        aria-label={t("Présentation de QR-Event")}
      >
        {SLIDES.map(({ icon: Icon, title, text }, i) => (
          <section
            key={title}
            className="flex w-full shrink-0 snap-center flex-col items-center justify-center px-8 text-center"
            aria-roledescription="diapositive"
            aria-label={`${i + 1} sur ${SLIDES.length}`}
            aria-hidden={i !== index}
          >
            <div className="relative mb-10 flex h-52 w-52 items-center justify-center">
              <span className="absolute inset-0 rounded-full bg-sunset opacity-15" aria-hidden="true" />
              <span className="absolute inset-6 rounded-full bg-sunset opacity-20" aria-hidden="true" />
              <span className="relative flex h-24 w-24 items-center justify-center rounded-3xl bg-sunset text-white shadow-glow">
                <Icon className="h-11 w-11" strokeWidth={1.8} />
              </span>
            </div>
            <h1 className="max-w-xs font-display text-[26px] font-extrabold leading-tight">{title}</h1>
            <p className="mt-3 max-w-xs text-[15px] leading-relaxed text-ink-500">{text}</p>
          </section>
        ))}
      </div>

      <footer className="px-6 pb-6 pt-2">
        <div className="mb-6 flex justify-center gap-2" aria-hidden="true">
          {SLIDES.map((s, i) => (
            <span key={s.title} className={`h-2 rounded-full transition-all ${i === index ? "w-6 bg-coral" : "w-2 bg-ink-200"}`} />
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
