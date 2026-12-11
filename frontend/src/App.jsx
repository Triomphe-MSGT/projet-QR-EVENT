import { Capacitor } from "@capacitor/core";
import AppRouter from "./routes/AppRouter";
import AppSplash from "./features/startup/AppSplash";
import { useServerWakeUp } from "./features/startup/useServerWakeUp";
import { t } from "@/i18n";

// Serveur en veille : écran de chargement dans l'application mobile, simple message sur le site
const IS_NATIVE_APP = Capacitor.isNativePlatform();

const App = () => {
  const { ready, phase, retry } = useServerWakeUp();
  return (
    <>
      <AppRouter />
      {!ready && IS_NATIVE_APP && <AppSplash phase={phase} onRetry={retry} />}
      {!ready && !IS_NATIVE_APP && phase === "waking" && (
        <p role="status" className="fixed inset-x-4 bottom-24 z-50 mx-auto w-fit rounded-full bg-inverse px-5 py-2.5 text-center text-sm text-inverse-foreground shadow-float">
          {t("Le serveur démarre, encore quelques secondes…")}
        </p>
      )}
    </>
  );
};

export default App;
