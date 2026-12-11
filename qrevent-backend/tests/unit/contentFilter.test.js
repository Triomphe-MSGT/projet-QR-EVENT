const { findBannedWord, assertCleanContent } = require("../../utils/contentFilter");

describe("filtre des mots pornographiques", () => {
  test.each([
    ["Soirée PORNO ce samedi", "porno"],
    ["Grande soirée p0rn", "porn"],
    ["p.o.r.n party", "porn"],
    ["P O R N", "porn"],
    ["pooorn", "porn"],
    ["Massage érotique Douala", "massage erotique"],
    ["Escort-girl disponible", "escort girl"],
    ["X X X", "xxx"],
    ["https://www.pornhub.com/live", "pornhub"],
  ])("bloque « %s »", (text, word) => {
    expect(findBannedWord(text)).toBe(word);
  });

  test.each([
    "Conférence sur l'égalité des sexes", "Concert à Essex", "Tee-shirts XXXL", "Exposition au Sussex",
    "Gala de charité 2026", "Cours de cuisine sexy ? non, épicée !", "Soirée 18+", "Festival de Pornic",
    "Documentaire sur la santé sexuelle", "Escorte officielle du président", "", null,
  ])("laisse passer « %s »", (text) => {
    expect(findBannedWord(text)).toBeNull();
  });

  test("mots ajoutés par BANNED_WORDS", () => {
    process.env.BANNED_WORDS = "Soirée privée adulte, machin";
    expect(findBannedWord("Une soirée privée adulte")).toBe("soiree privee adulte");
    delete process.env.BANNED_WORDS;
    expect(findBannedWord("Une soirée privée adulte")).toBeNull();
  });

  test("événement refusé avec le mot en cause, texte vide accepté", () => {
    expect(() => assertCleanContent({ name: "Nuit porno" })).toThrow(/« porno »/);
    expect(() => assertCleanContent({ name: "Gala", description: "Un beau gala", onlineLink: null })).not.toThrow();
  });
});
