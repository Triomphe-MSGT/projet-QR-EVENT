/**
 * E-mail contenant le code de vérification à 6 chiffres.
 */
const { escapeHtml } = require("./registrationEmail");

/**
 * @param {{ name?: string, code: string, minutes: number }} p
 * @returns {{ subject: string, text: string, html: string }}
 */
const buildVerificationCodeEmail = ({ name, code, minutes }) => {
  const greeting = name ? `Bonjour ${name},` : "Bonjour,";
  const subject = `${code} est votre code de vérification QR-Event`;
  const text = [
    greeting,
    "",
    "Voici votre code pour confirmer votre adresse e-mail sur QR-Event :",
    "",
    code,
    "",
    `Ce code expire dans ${minutes} minutes. Ne le communiquez à personne : l'équipe QR-Event ne vous le demandera jamais.`,
    "Si vous n'avez pas créé de compte, ignorez simplement cet e-mail.",
  ].join("\n");
  const html = `
  <div style="font-family:Arial,sans-serif;max-width:520px;margin:0 auto;border:1px solid #eee;border-radius:12px;overflow:hidden">
    <div style="background:linear-gradient(90deg,#FF8A00,#FF4D3D,#E5246B);padding:18px 22px">
      <span style="color:#fff;font-size:20px;font-weight:bold">qrevent</span>
    </div>
    <div style="padding:24px">
      <p style="color:#111827;margin:0 0 12px">${escapeHtml(greeting)}</p>
      <p style="color:#374151;line-height:1.6;margin:0 0 18px">Voici votre code pour confirmer votre adresse e-mail sur QR-Event :</p>
      <p style="font-size:34px;font-weight:bold;letter-spacing:10px;color:#111827;background:#f6f5f8;border-radius:12px;padding:16px;text-align:center;margin:0 0 18px">${escapeHtml(code)}</p>
      <p style="color:#374151;line-height:1.6;margin:0 0 8px">Ce code expire dans ${minutes} minutes. Ne le communiquez à personne : l'équipe QR-Event ne vous le demandera jamais.</p>
      <p style="color:#9ca3af;font-size:13px;margin:16px 0 0">Si vous n'avez pas créé de compte, ignorez simplement cet e-mail.</p>
    </div>
    <div style="background:#fafafa;padding:12px 22px;font-size:12px;color:#9ca3af">© ${new Date().getFullYear()} QR-Event</div>
  </div>`;
  return { subject, text, html };
};

module.exports = { buildVerificationCodeEmail };
