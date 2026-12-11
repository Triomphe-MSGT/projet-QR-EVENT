import { useState } from "react";
import { Eye, EyeOff, Loader2, QrCode, ScanLine, Ticket } from "lucide-react";
import Logo from "../../../components/ui/Logo";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useDispatch } from "react-redux";
import { useNavigate, useLocation, Link } from "react-router-dom";
import authService from "../../../services/authService";
import { isStrongPassword, PASSWORD_HINT } from "../password";
import { login } from "../../../slices/authSlice";
import { GoogleLogin } from "@react-oauth/google";
import { hasNativeGoogle, signInWithNativeGoogle } from "../nativeGoogle";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { t, LOCALE, lang } from "@/i18n";

/** Logo « G » de Google (couleurs officielles), pour le bouton de l'application Android. */
const GoogleMark = () => (
  <svg viewBox="0 0 48 48" className="h-5 w-5" aria-hidden="true">
    <path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.6 5.4 2.7 13.3l7.9 6.1C12.5 13.6 17.8 9.5 24 9.5z" />
    <path fill="#4285F4" d="M46.1 24.5c0-1.6-.1-3.1-.4-4.5H24v8.5h12.4c-.5 2.9-2.1 5.3-4.6 6.9l7.4 5.8c4.3-4 6.9-9.9 6.9-16.7z" />
    <path fill="#FBBC05" d="M10.6 28.6c-.5-1.4-.8-2.9-.8-4.6s.3-3.2.8-4.6l-7.9-6.1C1 16.6 0 20.2 0 24s1 7.4 2.7 10.7l7.9-6.1z" />
    <path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.4-5.8c-2.1 1.4-4.8 2.3-8.5 2.3-6.2 0-11.5-4.1-13.4-9.9l-7.9 6.1C6.6 42.6 14.6 48 24 48z" />
  </svg>
);

const AuthFormRegisterConnection = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const location = useLocation();

  // Page d'où vient l'utilisateur (ex. l'événement où il a touché « S'inscrire ») :
  // on l'y ramène après connexion au lieu de l'envoyer sur l'accueil.
  const from = location.state?.from;
  const returnTo = from ? `${from.pathname || ""}${from.search || ""}` : null;
  const reason = location.state?.reason;

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [activeTab, setActiveTab] = useState("Connexion");

  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");

  const [registerEmail, setRegisterEmail] = useState("");
  const [registerUsername, setRegisterUsername] = useState("");
  const [registerPassword, setRegisterPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  
  const [showPassword, setShowPassword] = useState(false);

  const goAfterAuth = (role) => {
    if (returnTo && returnTo !== "/login") return navigate(returnTo, { replace: true });
    if (role === "Organisateur") return navigate("/dashboard");
    if (role === "Administrateur") return navigate("/admin");
    return navigate("/home");
  };

  /** Compte pas encore vérifié : direction l'écran de saisie du code reçu par e-mail. */
  const goToVerification = ({ email, retryIn }) =>
    navigate("/verify-email", { state: { email, retryIn, returnTo: returnTo && returnTo !== "/login" ? returnTo : null } });

  const handleLogin = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const data = await authService.login(loginEmail, loginPassword);
      dispatch(login(data));
      await queryClient.invalidateQueries({ queryKey: ["userProfile"] });
      await queryClient.invalidateQueries({ queryKey: ["userEvents"] });

      goAfterAuth(data.user.role);
    } catch (err) {
      if (err.code === "EMAIL_NOT_VERIFIED") return goToVerification({ email: err.email || loginEmail, retryIn: err.retryIn });
      setError(err.message || t("Erreur lors de la connexion"));
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    setError("");

    if (registerPassword !== confirmPassword) {
      setError(t("Les mots de passe ne correspondent pas"));
      return;
    }

    if (!isStrongPassword(registerPassword)) {
      setError(PASSWORD_HINT);
      return;
    }

    setLoading(true);
    try {
      const payload = {
        nom: registerUsername,
        email: registerEmail,
        password: registerPassword,
      };

      const pending = await authService.register(payload);
      goToVerification(pending);
    } catch (err) {
      setError(err.message || t("Erreur lors de l'inscription"));
    } finally {
      setLoading(false);
    }
  };

  /** Bouton Google du site : le jeton arrive dans credentialResponse.credential. */
  const handleGoogle = (credentialResponse) => {
    if (!credentialResponse?.credential) {
      setError(t("Impossible de récupérer le token Google"));
      return;
    }
    return finishGoogle(credentialResponse.credential);
  };

  /** Application Android : choix du compte par-dessus l'application, sans en sortir. */
  const handleNativeGoogle = async () => {
    setError("");
    try {
      const idToken = await signInWithNativeGoogle();
      if (idToken) await finishGoogle(idToken);
    } catch (err) {
      console.error(err);
      setError(t("Connexion Google impossible sur ce téléphone. Réessayez, ou utilisez votre e-mail."));
    }
  };

  const finishGoogle = async (idToken) => {
    setLoading(true);
    try {
      const { isNewAccount, ...session } = await authService.googleLogin(idToken);
      dispatch(login(session));
      await queryClient.invalidateQueries({ queryKey: ["userProfile"] });
      await queryClient.invalidateQueries({ queryKey: ["userEvents"] });

      // Compte créé à l'instant : choix des centres d'intérêt (seulement à l'inscription)
      if (isNewAccount) {
        return navigate("/centres-interet", { replace: true, state: { next: returnTo && returnTo !== "/login" ? returnTo : "/home" } });
      }
      goAfterAuth(session.user.role);
    } catch (err) {
      console.error(err);
      const errorMessage = err.response?.data?.message || err.message;
      setError(
        activeTab === "Inscription"
          ? t("Erreur inscription Google: {0}", errorMessage)
          : t("Erreur connexion Google: {0}", errorMessage)
      );
    } finally {
      setLoading(false);
    }
  };

  const isLogin = activeTab === "Connexion";
  const switchTab = (tab) => {
    setActiveTab(tab);
    setError("");
  };
  const passwordToggle = (
    <button type="button" aria-label={showPassword ? t("Masquer le mot de passe") : t("Afficher le mot de passe")} onClick={() => setShowPassword((v) => !v)} className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 text-ink-400">
      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
    </button>
  );
  const pwType = showPassword ? "text" : "password";

  return (
    <div className="aurora grid min-h-screen lg:grid-cols-2">
      {/* Panneau de marque (ordinateur) */}
      <aside className="relative m-3 hidden flex-col justify-between overflow-hidden rounded-[2rem] bg-night p-12 text-white lg:flex">
        <div className="pointer-events-none absolute -right-24 -top-24 h-96 w-96 rounded-full bg-sunset opacity-50 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-40 -left-20 h-96 w-96 rounded-full bg-berry opacity-30 blur-3xl" />
        <Link to="/home" className="relative"><Logo size={36} light /></Link>
        <div className="relative max-w-md">
          <h2 className="text-5xl font-extrabold leading-[1.05] text-white">{t("Vos événements, un QR code,")}{" "}<span className="text-gradient">{t("et c'est parti.")}</span></h2>
          <ul className="mt-8 space-y-3 text-white/80">
            <li className="flex items-center gap-3"><span className="glass-icon h-9 w-9"><Ticket className="h-4 w-4" /></span>{" "}{t("Réservez en quelques secondes")}</li>
            <li className="flex items-center gap-3"><span className="glass-icon h-9 w-9"><QrCode className="h-4 w-4" /></span>{" "}{t("Votre billet toujours dans la poche")}</li>
            <li className="flex items-center gap-3"><span className="glass-icon h-9 w-9"><ScanLine className="h-4 w-4" /></span>{" "}{t("Contrôle des entrées pour les organisateurs")}</li>
          </ul>
        </div>
        <p className="relative text-sm text-white/50">© {new Date().getFullYear()}{" "}{t("QR-Event")}</p>
      </aside>

      {/* Formulaire */}
      <main className="flex items-center justify-center px-5 py-10 sm:px-10">
        <div className="w-full max-w-sm">
          <Link to="/home" className="mb-10 inline-block lg:hidden"><Logo size={36} /></Link>
          <h1 className="text-[32px] font-extrabold leading-tight">{isLogin ? t("Bon retour parmi nous") : t("Créer un compte")}</h1>
          <p className="mt-1 text-sm text-ink-500">{isLogin ? t("Connectez-vous pour retrouver vos billets.") : t("Gratuit, en moins d'une minute.")}</p>
          {returnTo && (
            <p className="mt-4 rounded-xl bg-orange-50 p-3 text-sm text-ink-700">
              {reason === "register"
                ? t("Connectez-vous ou créez un compte gratuit pour recevoir votre billet QR. Vous reviendrez ensuite directement sur l'événement.")
                : t("Connectez-vous pour continuer. Vous reviendrez ensuite sur la page demandée.")}
            </p>
          )}

          <Tabs value={activeTab} onValueChange={switchTab} className="mt-6">
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="Connexion">{t("Connexion")}</TabsTrigger>
              <TabsTrigger value="Inscription">{t("Inscription")}</TabsTrigger>
            </TabsList>
          </Tabs>

          {error && <p role="alert" className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}

          {isLogin ? (
            <form onSubmit={handleLogin} className="mt-6 space-y-4">
              <div>
                <Label htmlFor="login-email">{t("Email")}</Label>
                <Input id="login-email" type="email" value={loginEmail} onChange={(e) => setLoginEmail(e.target.value)} autoComplete="email" required />
              </div>
              <div>
                <div className="flex items-center justify-between">
                  <Label htmlFor="login-password">{t("Mot de passe")}</Label>
                  <Link to="/forgot-password" className="mb-1.5 text-xs font-semibold text-coral hover:underline">{t("Mot de passe oublié ?")}</Link>
                </div>
                <div className="relative">
                  <Input id="login-password" type={pwType} className="pr-11" value={loginPassword} onChange={(e) => setLoginPassword(e.target.value)} autoComplete="current-password" required />
                  {passwordToggle}
                </div>
              </div>
              <Button type="submit" disabled={loading} size="lg" className="w-full">
                {loading ? <Loader2 className="h-5 w-5 animate-spin" /> : t("Se connecter")}
              </Button>
            </form>
          ) : (
            <form onSubmit={handleRegister} className="mt-6 space-y-4">
              <div>
                <Label htmlFor="reg-name">{t("Nom complet")}</Label>
                <Input id="reg-name" value={registerUsername} onChange={(e) => setRegisterUsername(e.target.value)} autoComplete="name" required />
              </div>
              <div>
                <Label htmlFor="reg-email">{t("Email")}</Label>
                <Input id="reg-email" type="email" value={registerEmail} onChange={(e) => setRegisterEmail(e.target.value)} autoComplete="email" required />
              </div>
              <div>
                <Label htmlFor="reg-password">{t("Mot de passe")}</Label>
                <div className="relative">
                  <Input id="reg-password" type={pwType} className="pr-11" value={registerPassword} onChange={(e) => setRegisterPassword(e.target.value)} autoComplete="new-password" required />
                  {passwordToggle}
                </div>
                <p className="mt-1 text-xs text-ink-500">{PASSWORD_HINT}</p>
              </div>
              <div>
                <Label htmlFor="reg-confirm">{t("Confirmer le mot de passe")}</Label>
                <Input id="reg-confirm" type={pwType} value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} autoComplete="new-password" required />
              </div>
              <Button type="submit" disabled={loading} size="lg" className="w-full">
                {loading ? <Loader2 className="h-5 w-5 animate-spin" /> : t("Créer mon compte")}
              </Button>
            </form>
          )}

          <div className="my-6 flex items-center gap-3 text-xs text-ink-400">
            <span className="h-px flex-1 bg-ink-200" /> ou <span className="h-px flex-1 bg-ink-200" />
          </div>
          <div className="flex justify-center">
            {hasNativeGoogle() ? (
              <button
                type="button"
                onClick={handleNativeGoogle}
                disabled={loading}
                className="flex h-11 w-full max-w-[320px] items-center justify-center gap-3 rounded-full border border-ink-200 bg-surface px-5 text-sm font-medium text-ink-800 transition hover:bg-ink-50 disabled:opacity-60"
              >
                <GoogleMark />
                {isLogin ? t("Se connecter avec Google") : t("S'inscrire avec Google")}
              </button>
            ) : (
              <GoogleLogin onSuccess={handleGoogle} onError={() => setError(t("Connexion Google impossible"))} shape="pill" width="320" locale={lang} text={isLogin ? "signin_with" : "signup_with"} />
            )}
          </div>

          {!isLogin && (
            <p className="mt-6 text-center text-xs leading-relaxed text-ink-500">
              {t("En créant un compte, vous acceptez les")}{" "}<Link to="/cgu" className="underline">{t("conditions d'utilisation")}</Link>{" "}{t("et la")}{" "}<Link to="/confidentialite" className="underline">{t("politique de confidentialité")}</Link>.
            </p>
          )}

          <p className="mt-8 text-center text-sm text-ink-500">
            <Link to={returnTo || "/home"} className="font-medium text-ink-700 hover:underline">{returnTo ? t("Revenir sans me connecter") : t("Continuer sans compte")}</Link>
          </p>
        </div>
      </main>
    </div>
  );
};

export default AuthFormRegisterConnection;
