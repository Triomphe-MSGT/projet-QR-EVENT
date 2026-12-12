const fs = require("fs");
const path = require("path");
const express = require("express");
const request = require("supertest");
const { translate, translateResponses, langOf, explicitLang } = require("../../utils/i18n");
const EN = require("../../utils/i18n/en");

const ROOT = path.join(__dirname, "..", "..");

// Messages réservés à l'administration des événements relayés, ou codes techniques
const NOT_TRANSLATED = new Set([
  "expired",
  "invalid",
  "locked",
  "{0} n'est pas configurée sur le serveur. Ajoutez la clé sur Render (voir RELAIS.md), ou importez un fichier.",
  "contenu interdit (« {0} »)",
  "déjà sur QR-Event",
  "{0} événements au plus par envoi.",
  "Aucun événement à publier.",
]);

/** Messages écrits dans le code : erreurs levées et champs error / message / reason des réponses. */
const messagesInCode = () => {
  const files = [];
  const walk = (dir) => {
    for (const name of fs.readdirSync(dir)) {
      const full = path.join(dir, name);
      if (fs.statSync(full).isDirectory()) walk(full);
      else if (name.endsWith(".js")) files.push(full);
    }
  };
  ["controllers", "services", "routes", "utils", "models"].forEach((dir) => walk(path.join(ROOT, dir)));
  files.push(path.join(ROOT, "app.js"));

  const re = /(?:(?:badRequest|notFound|forbidden|conflict|unauthorized)\(|HttpError\(\s*\d+\s*,|(?:error|message|reason)\s*:)\s*(?:"((?:[^"\\]|\\.)*)"|`((?:[^`\\]|\\.)*)`)/g;
  const found = new Set();
  for (const file of files) {
    if (file.includes(`${path.sep}i18n${path.sep}`)) continue;
    const source = fs.readFileSync(file, "utf8");
    let m;
    while ((m = re.exec(source))) {
      let text = m[1] ?? m[2];
      if (m[2] !== undefined) {
        if (/\$\{[^}]*$/.test(text)) continue; // gabarit imbriqué : vérifié par les tests de phrases ci-dessous
        let i = 0;
        text = text.replace(/\$\{[^}]*\}/g, () => `{${i++}}`);
      }
      text = text.replace(/\\"/g, '"');
      if (/[a-zA-Zé]{3}/.test(text)) found.add(text);
    }
  }
  return [...found];
};

describe("i18n serveur", () => {
  test("chaque message du code a sa traduction anglaise", () => {
    const missing = messagesInCode().filter((text) => !NOT_TRANSLATED.has(text) && !Object.prototype.hasOwnProperty.call(EN, text));
    expect(missing).toEqual([]);
  });

  test("les valeurs {0}, {1}… sont les mêmes en français et en anglais", () => {
    const vars = (s) => (s.match(/\{\d\}/g) || []).sort().join();
    const wrong = Object.entries(EN).filter(([fr, en]) => vars(fr) !== vars(en));
    expect(wrong).toEqual([]);
  });

  test("traduit les phrases exactes et les phrases à valeurs", () => {
    expect(translate("Événement introuvable.", "en")).toBe("Event not found.");
    expect(translate("Événement introuvable.", "fr")).toBe("Événement introuvable.");
    expect(translate("Événement introuvable.")).toBe("Événement introuvable.");
    expect(translate('Inscription confirmée à "Fête de la musique". QR disponible.', "en")).toBe('Registration confirmed for "Fête de la musique". QR available.');
    expect(translate("Awa a confirmé sa présence à « Gala 2026 ».", "en")).toBe("Awa confirmed attendance at “Gala 2026”.");
    expect(translate("Cette demande est déjà validée.", "en")).toBe("This request has already been approved.");
    expect(translate("Le prix de cet événement est invalide (multiple de 5 F requis).", "en")).toBe("The price of this event is invalid (must be a multiple of 5 F).");
    expect(translate('Votre demande de billet pour "Gala" n\'a pas été validée. Motif : complet', "en")).toBe('Your ticket request for "Gala" was not approved. Reason: complet');
  });

  test("rappels : date et heure traduites, ville conservée", () => {
    expect(translate("« Gala » a lieu samedi 14 décembre à 18:00 à Douala. Pensez à votre billet QR.", "en")).toBe(
      "“Gala” takes place Saturday 14 December at 18:00 in Douala. Remember your QR ticket."
    );
    expect(translate("« Gala » a lieu samedi 14 décembre à 18:00. Pensez à votre billet QR.", "en")).toBe(
      "“Gala” takes place Saturday 14 December at 18:00. Remember your QR ticket."
    );
  });

  test("texte inconnu ou contenu saisi : laissé tel quel", () => {
    expect(translate("Soirée afro chez Paul", "en")).toBe("Soirée afro chez Paul");
    expect(translate("", "en")).toBe("");
    expect(translate(undefined, "en")).toBe(undefined);
  });

  test("langue de la requête", () => {
    expect(langOf({ headers: { "accept-language": "en" } })).toBe("en");
    expect(langOf({ headers: { "accept-language": "en-GB,en;q=0.9" } })).toBe("en");
    expect(langOf({ headers: { "accept-language": "fr" } })).toBe("fr");
    expect(langOf({ headers: {} })).toBe("fr");
    expect(explicitLang({ headers: { "accept-language": "en" } })).toBe("en");
    expect(explicitLang({ headers: { "accept-language": "en-GB,en;q=0.9" } })).toBe(null);
  });

  describe("middleware des réponses", () => {
    const app = express();
    app.use(translateResponses);
    app.get("/error", (req, res) => res.status(404).json({ error: "Événement introuvable.", code: "X" }));
    app.get("/data", (req, res) => res.json({ name: "Événement introuvable.", items: [{ message: "Événement introuvable." }] }));
    app.get("/list", (req, res) => res.json([{ error: "Événement introuvable." }]));
    app.get("/model", (req, res) => {
      const doc = Object.create({ toJSON() { return { message: "Événement introuvable.", kept: true }; } });
      doc.message = "Événement introuvable.";
      res.json(doc);
    });

    test("anglais : message traduit, le reste intact", async () => {
      const res = await request(app).get("/error").set("Accept-Language", "en");
      expect(res.status).toBe(404);
      expect(res.body).toEqual({ error: "Event not found.", code: "X" });
    });

    test("français ou sans en-tête : rien ne change", async () => {
      expect((await request(app).get("/error").set("Accept-Language", "fr")).body.error).toBe("Événement introuvable.");
      expect((await request(app).get("/error")).body.error).toBe("Événement introuvable.");
    });

    test("données, tableaux et documents : jamais modifiés", async () => {
      expect((await request(app).get("/data").set("Accept-Language", "en")).body).toEqual({ name: "Événement introuvable.", items: [{ message: "Événement introuvable." }] });
      expect((await request(app).get("/list").set("Accept-Language", "en")).body).toEqual([{ error: "Événement introuvable." }]);
      expect((await request(app).get("/model").set("Accept-Language", "en")).body).toEqual({ message: "Événement introuvable.", kept: true });
    });
  });

  test("e-mail simple : textes traduits pour un destinataire anglophone", () => {
    const { buildSimpleEmail } = require("../../templates/simpleEmail");
    const mail = buildSimpleEmail({ title: "Rappel : Gala", lines: ["Bonjour Awa,", "Motif : complet"], buttonText: "Voir l'événement", buttonUrl: "https://x.test/e", lang: "en" });
    expect(mail.text).toContain("Reminder: Gala");
    expect(mail.text).toContain("Hello Awa,");
    expect(mail.html).toContain("View the event");
    const fr = buildSimpleEmail({ title: "Rappel : Gala", lines: ["Bonjour Awa,"], buttonUrl: "https://x.test/e" });
    expect(fr.text).toContain("Rappel : Gala");
    expect(fr.html).toContain("Ouvrir");
  });
});
