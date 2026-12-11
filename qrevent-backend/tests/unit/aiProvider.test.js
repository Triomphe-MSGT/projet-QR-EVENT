/** Choix de l'IA (Gemini gratuit en priorité) et anti-mise en veille. */
jest.mock("axios");
const axios = require("axios");
const discovery = require("../../services/eventDiscovery");
const { startKeepAlive } = require("../../services/keepAliveService");

const KEYS = ["GEMINI_API_KEY", "ANTHROPIC_API_KEY", "RENDER_EXTERNAL_URL"];
const reply = { data: { choices: [{ message: { content: '```json\n{"events":[{"name":"Ngondo"}]}\n```' } }] } };

beforeEach(() => {
  KEYS.forEach((k) => delete process.env[k]);
  axios.post.mockReset();
});

test("Gemini est utilisé quand sa clé existe, même avec une clé Anthropic", async () => {
  process.env.GEMINI_API_KEY = "g";
  process.env.ANTHROPIC_API_KEY = "a";
  axios.post.mockResolvedValue(reply);
  const events = await discovery.extractEvents("texte", { sourceUrl: "https://x.cm" });
  expect(events[0]).toMatchObject({ name: "Ngondo", sourceUrl: "https://x.cm" });
  expect(axios.post.mock.calls[0][0]).toMatch(/generativelanguage/);
  expect(discovery.status().ai).toBe(true);
});

test("Anthropic sinon ; sans clé, 503", async () => {
  await expect(discovery.extractEvents("t")).rejects.toMatchObject({ status: 503 });
  process.env.ANTHROPIC_API_KEY = "a";
  axios.post.mockResolvedValue({ data: { content: [{ type: "text", text: '{"events":[]}' }] } });
  await discovery.extractEvents("t");
  expect(axios.post.mock.calls[0][0]).toMatch(/anthropic/);
});

test("limite de débit Gemini (429) : réessaie", async () => {
  process.env.GEMINI_API_KEY = "g";
  jest.spyOn(global, "setTimeout").mockImplementation((fn) => fn());
  axios.post.mockRejectedValueOnce({ response: { status: 429 } }).mockResolvedValueOnce(reply);
  expect(await discovery.extractEvents("t")).toHaveLength(1);
  setTimeout.mockRestore();
});

test("pas d'anti-veille hors de Render", () => {
  expect(startKeepAlive()).toBeNull();
});
