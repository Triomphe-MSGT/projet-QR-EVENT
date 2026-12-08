/**
 * Anti-injection NoSQL : les opérateurs MongoDB envoyés par un client sont retirés.
 */
const { sanitizeInput, stripOperators } = require("../../utils/sanitizeInput");

describe("sanitizeInput", () => {
  test("retire un opérateur placé à la place d'une valeur", () => {
    const req = { body: { email: { $ne: "" }, password: "x" }, query: {}, params: {} };
    const next = jest.fn();
    sanitizeInput(req, {}, next);
    expect(req.body).toEqual({ email: {}, password: "x" });
    expect(next).toHaveBeenCalled();
  });

  test("retire les clés $ et les chemins pointés, à toute profondeur et dans les tableaux", () => {
    const value = { a: { b: [{ $where: "1" }, { ok: 1 }] }, "role.name": "x", $or: [], keep: "oui" };
    expect(stripOperators(value)).toBe(3);
    expect(value).toEqual({ a: { b: [{}, { ok: 1 }] }, keep: "oui" });
  });

  test("laisse intactes les valeurs ordinaires (y compris un texte commençant par $)", () => {
    const req = { body: { price: "$10", tags: ["a", "b"] }, query: { page: "2" }, params: { id: "abc" } };
    sanitizeInput(req, {}, () => {});
    expect(req.body).toEqual({ price: "$10", tags: ["a", "b"] });
    expect(req.query).toEqual({ page: "2" });
  });
});
