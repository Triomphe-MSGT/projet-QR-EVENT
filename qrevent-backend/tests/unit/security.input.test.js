/**
 * Entrées malveillantes : traduction (lenteur voulue), e-mails (code injecté), requêtes MongoDB.
 */
const { translate } = require("../../utils/i18n");
const { buildSimpleEmail } = require("../../templates/simpleEmail");
const { buildRegistrationEmail } = require("../../templates/registrationEmail");
const { sanitizeInput } = require("../../utils/sanitizeInput");

const timed = (fn) => {
  const start = process.hrtime.bigint();
  const result = fn();
  return { result, ms: Number(process.hrtime.bigint() - start) / 1e6 };
};

describe("traduction : texte piégé", () => {
  const big = "a".repeat(200_000);
  const cases = {
    "très long texte sans correspondance": big,
    "début d'une phrase connue puis texte énorme": `« ${big}`,
    "rappel presque correct": `« ${big} » a lieu ${big} à ${big}`,
    "refus de billet presque correct": `Votre demande de billet pour "${big} n'a pas été validée. Motif : `,
    "beaucoup de guillemets": "« ".repeat(50_000) + " » a lieu ",
  };
  test.each(Object.entries(cases))("%s : traité vite (moins de 1 s)", (label, text) => {
    const { ms } = timed(() => translate(text, "en"));
    expect(ms).toBeLessThan(1000);
  });

  test("la traduction ne casse pas une valeur qui ressemble à un modèle", () => {
    expect(translate("« $& $1 {0} » a lieu demain à 18:00, en ligne. Pensez à votre billet QR.", "en")).toEqual(expect.any(String));
  });
});

describe("e-mails : rien n'est exécuté", () => {
  const evil = '<img src=x onerror="alert(1)"><script>alert(2)</script>';

  test("buildSimpleEmail neutralise le HTML du titre, des lignes et du bouton", () => {
    const { html } = buildSimpleEmail({ title: evil, lines: [evil], buttonText: evil, buttonUrl: "https://qr-event.cm/x", lang: "en" });
    expect(html).not.toMatch(/<script|<img/i); // le texte reste visible, mais jamais comme balise
    expect(html).toContain("&lt;script&gt;");
  });

  test("le lien du bouton ne peut pas être un javascript:", () => {
    const { html } = buildSimpleEmail({ title: "T", lines: [], buttonText: "Ouvrir", buttonUrl: "javascript:alert(1)" });
    expect(html).not.toMatch(/href="javascript:/i);
  });

  test("buildRegistrationEmail neutralise le nom de l'événement et du participant", () => {
    const { html } = buildRegistrationEmail({ participantName: evil, event: { name: evil, city: evil, startDate: new Date("2030-01-01") }, hasQrCode: false, lang: "fr" });
    expect(html).not.toMatch(/<script|<img src=x/i);
  });
});

describe("requêtes MongoDB : opérateurs retirés", () => {
  test("{ $ne } et { $gt } envoyés par un client sont supprimés", () => {
    const req = { body: { email: { $ne: null }, password: { $gt: "" }, nested: { a: { $where: "1" } } }, query: { q: { $regex: ".*" } }, params: {} };
    sanitizeInput(req, {}, () => {});
    expect(JSON.stringify(req.body)).not.toContain("$");
    expect(JSON.stringify(req.query)).not.toContain("$");
  });
});
