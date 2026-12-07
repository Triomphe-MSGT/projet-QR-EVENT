import { Capacitor } from "@capacitor/core";
import AppRouter from "./routes/AppRouter";
import AppSplash from "./features/startup/AppSplash";
import { useServerWakeUp } from "./features/startup/useServerWakeUp";

// L'écran de chargement ne concerne que l'application mobile (le site web s'affiche directement)
const IS_NATIVE_APP = Capacitor.isNativePlatform();

const App = () => {
  const { ready, phase, retry } = useServerWakeUp({ enabled: IS_NATIVE_APP });
  return (
    <>
      <AppRouter />
      {!ready && <AppSplash phase={phase} onRetry={retry} />}
    </>
  );
};

export default App;
