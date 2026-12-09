const { findImageInHtml, findDescriptionInHtml } = require("../../services/announceImage");
const { isPrivateIp, assertPublicUrl } = require("../../utils/safeFetch");

describe("findImageInHtml", () => {
  test("og:image relatif rendu absolu", () => {
    const html = '<head><meta property="og:image" content="/img/affiche.jpg?a=1&amp;b=2"></head>';
    expect(findImageInHtml(html, "https://exemple.cm/agenda/concert")).toBe("https://exemple.cm/img/affiche.jpg?a=1&b=2");
  });
  test("og:image prioritaire sur twitter:image, attributs dans le désordre", () => {
    const html = '<meta name="twitter:image" content="https://a.cm/t.jpg"><meta content="https://a.cm/o.jpg" property="og:image">';
    expect(findImageInHtml(html, "https://a.cm/")).toBe("https://a.cm/o.jpg");
  });
  test("link rel=image_src en dernier recours, null sans image", () => {
    expect(findImageInHtml('<link rel="image_src" href="https://a.cm/i.png">', "https://a.cm/")).toBe("https://a.cm/i.png");
    expect(findImageInHtml("<p>rien</p>", "https://a.cm/")).toBeNull();
  });
});

describe("safeFetch : adresses internes refusées", () => {
  test.each(["127.0.0.1", "10.1.2.3", "172.20.0.1", "192.168.1.10", "169.254.169.254", "::1", "fd00::1", "::ffff:127.0.0.1"])("%s est interne", (ip) => {
    expect(isPrivateIp(ip)).toBe(true);
  });
  test("une adresse publique passe", () => {
    expect(isPrivateIp("41.202.219.10")).toBe(false);
  });
  test("refuse localhost, file:// et les identifiants dans l'adresse", async () => {
    await expect(assertPublicUrl("http://127.0.0.1/admin")).rejects.toThrow("interne");
    await expect(assertPublicUrl("file:///etc/passwd")).rejects.toThrow("http");
    await expect(assertPublicUrl("https://u:p@exemple.cm/")).rejects.toThrow("identifiants");
  });
});

describe("findDescriptionInHtml", () => {
  test("og:description d'abord, entités décodées, balises retirées", () => {
    const html = '<meta name="description" content="Courte description générale du site web"><meta property="og:description" content="Concert &amp; dîner : l&#39;orchestre joue &lt;b&gt;live&lt;/b&gt; à Akwa">';
    expect(findDescriptionInHtml(html)).toBe("Concert & dîner : l'orchestre joue live à Akwa");
  });
  test("texte trop court ignoré, null sans description", () => {
    expect(findDescriptionInHtml('<meta name="description" content="Accueil">')).toBeNull();
    expect(findDescriptionInHtml("<p>rien</p>")).toBeNull();
  });
});
