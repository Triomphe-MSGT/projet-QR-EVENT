/**
 * Connexion Google native sur Android (Credential Manager) : la liste des comptes Google
 * du téléphone s'ouvre par-dessus l'application, sans navigateur ni sortie de l'app.
 * Sur le site web, c'est le bouton Google habituel (@react-oauth/google) qui sert.
 */
import { Capacitor } from "@capacitor/core";
import { SocialLogin } from "@capgo/capacitor-social-login";
import { GOOGLE_WEB_CLIENT_ID } from "../../config/google";
import { t } from "@/i18n";

export const hasNativeGoogle = () => Capacitor.isNativePlatform();

let ready = null;
const init = () => {
  ready ??= SocialLogin.initialize({ google: { webClientId: GOOGLE_WEB_CLIENT_ID, mode: "online" } }).catch((err) => {
    ready = null;
    throw err;
  });
  return ready;
};

/** Ouvre le choix du compte Google et renvoie le jeton d'identité, ou null si l'utilisateur annule. */
export const signInWithNativeGoogle = async () => {
  await init();
  try {
    const { result } = await SocialLogin.login({ provider: "google", options: { style: "bottom" } });
    if (!result?.idToken) throw new Error(t("Google n'a pas renvoyé de jeton."));
    return result.idToken;
  } catch (err) {
    // Fenêtre fermée par l'utilisateur : pas une erreur à afficher
    if (/cancel/i.test(String(err?.message || err))) return null;
    throw err;
  }
};
