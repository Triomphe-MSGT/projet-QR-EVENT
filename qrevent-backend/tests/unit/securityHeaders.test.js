process.env.TEST_MONGODB_URI = process.env.TEST_MONGODB_URI || "mongodb://127.0.0.1:27017/qrevent-test";
const mongoose = require("mongoose");
jest.spyOn(mongoose, "connect").mockResolvedValue(mongoose);
jest.mock("../../models/category", () => require("../helpers/mockModels").createMockModel());
jest.mock("../../models/event", () => require("../helpers/mockModels").createMockModel());

const supertest = require("supertest");
const api = supertest(require("../../app"));

describe("en-têtes de sécurité", () => {
  test("présents sur l'API, technologie masquée", async () => {
    const res = await api.get("/api/health").expect(200);
    expect(res.headers["x-powered-by"]).toBeUndefined();
    expect(res.headers["strict-transport-security"]).toMatch(/max-age=\d+/);
    expect(res.headers["x-content-type-options"]).toBe("nosniff");
    expect(res.headers["x-frame-options"]).toBe("DENY");
    expect(res.headers["content-security-policy"]).toContain("frame-ancestors 'none'");
    expect(res.headers["permissions-policy"]).toContain("camera=(self)");
  });

  test.each(["/.env", "/.git/config", "/uploads/.htaccess", "/a/.ssh/id_rsa"])("%s : 404, jamais la page d'accueil", async (path) => {
    const res = await api.get(path).expect(404);
    expect(res.text).not.toMatch(/<html/i);
  });

  test("/.well-known reste accessible (pas bloqué par la règle)", async () => {
    const res = await api.get("/.well-known/assetlinks.json");
    expect(res.status).not.toBe(500);
  });
});
