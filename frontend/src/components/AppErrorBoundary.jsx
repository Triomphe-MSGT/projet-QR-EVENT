import { Component } from "react";
import { LogoMark } from "./ui/Logo";
import { isStaleBuildError, reloadOnceForUpdate } from "../app/staleBuild";
import { t } from "@/i18n";

/**
 * Filet de sécurité de toute l'application : une erreur d'affichage montre un message
 * avec « Recharger » au lieu d'une page blanche. Si l'erreur vient d'une ancienne version
 * gardée en mémoire, la page se recharge d'elle-même une fois.
 */
class AppErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error) {
    if (isStaleBuildError(error)) reloadOnceForUpdate();
    else console.error("Erreur d'affichage :", error);
  }

  render() {
    const { error } = this.state;
    if (!error) return this.props.children;
    const update = isStaleBuildError(error);
    return (
      <main role="alert" className="flex min-h-screen flex-col items-center justify-center gap-4 bg-page px-6 text-center">
        <LogoMark size={56} className="rounded-2xl" />
        <h1 className="text-xl font-bold text-ink-950">{update ? t("Nouvelle version disponible") : t("Une erreur est survenue")}</h1>
        <p className="max-w-sm text-sm text-ink-500">
          {update ? t("QR-Event a été mis à jour. Rechargez pour continuer.") : t("Rechargez la page. Si le problème continue, revenez à l'accueil.")}
        </p>
        <div className="flex flex-wrap justify-center gap-2">
          <button type="button" onClick={() => window.location.reload()} className="btn-primary rounded-full px-5 py-2.5 text-sm font-semibold">
            {t("Recharger")}
          </button>
          <a href="/home" className="rounded-full border border-ink-200 px-5 py-2.5 text-sm font-semibold text-ink-900">{t("Retour à l'accueil")}</a>
        </div>
      </main>
    );
  }
}

export default AppErrorBoundary;
