/**
 * Fin de vie des événements : fiche d'historique 2 jours après la fin, puis suppression.
 */
const mockModel = () => require("../helpers/mockModels").createMockModel();
jest.mock("../../models/event", () => mockModel());
jest.mock("../../models/eventArchive", () => mockModel());
jest.mock("../../models/inscription", () => mockModel());
jest.mock("../../models/invitation", () => mockModel());
jest.mock("../../models/Notification", () => mockModel());
jest.mock("../../models/relayInterest", () => mockModel());
jest.mock("../../models/user", () => mockModel());
jest.mock("../../models/category", () => mockModel());

const Event = require("../../models/event");
const EventArchive = require("../../models/eventArchive");
const Inscription = require("../../models/inscription");
const Invitation = require("../../models/invitation");
const { query } = require("../helpers/mockModels");
const { archiveFinishedEvents, deleteOrganizerContent } = require("../../services/eventCleanupService");
const { parseCloudinaryUrl } = require("../../utils/cloudinaryAssets");

const NOW = new Date("2030-06-10T12:00:00Z");
const day = (offset) => new Date(NOW.getTime() + offset * 24 * 3600 * 1000);
const event = (id, startDate, extra = {}) => ({ _id: id, name: `E${id}`, organizer: "org1", startDate, likes: [1, 2], category: { name: "Concerts" }, ...extra });

beforeEach(() => {
  [Event, EventArchive, Inscription, Invitation].forEach((m) => m.reset());
  Inscription.countDocuments.mockResolvedValue(4);
  Invitation.countDocuments.mockResolvedValue(1);
});

describe("archiveFinishedEvents", () => {
  test("archive seulement les événements finis depuis plus de 2 jours", async () => {
    Event.find.mockReturnValue(query([event("old", day(-5)), event("recent", day(-1))]));
    const archived = await archiveFinishedEvents(NOW);
    expect(archived).toBe(1);
    expect(EventArchive.updateOne).toHaveBeenCalledTimes(1);
    const [filter, update, options] = EventArchive.updateOne.mock.calls[0];
    expect(filter).toEqual({ eventId: "old" });
    expect(options).toEqual({ upsert: true });
    expect(update.$setOnInsert).toMatchObject({ name: "Eold", categoryName: "Concerts", stats: { registered: 5, attended: 5, likes: 2 } });
    expect(Event.deleteOne).toHaveBeenCalledWith({ _id: "old" });
    expect(Inscription.deleteMany).toHaveBeenCalledWith({ event: "old" });
  });

  test("un événement sur plusieurs jours compte à partir de sa date de fin", async () => {
    Event.find.mockReturnValue(query([event("multi", day(-6), { endDate: day(-1) })]));
    expect(await archiveFinishedEvents(NOW)).toBe(0);
    expect(Event.deleteOne).not.toHaveBeenCalled();
  });
});

describe("deleteOrganizerContent", () => {
  test("supprime tous les événements et l'historique de l'organisateur", async () => {
    Event.find.mockReturnValue(query([event("a", day(3)), event("b", day(9))]));
    expect(await deleteOrganizerContent("org1")).toBe(2);
    expect(Event.deleteOne).toHaveBeenCalledTimes(2);
    expect(EventArchive.deleteMany).toHaveBeenCalledWith({ organizer: "org1" });
  });
});

describe("parseCloudinaryUrl", () => {
  test("retrouve l'identifiant et le type du fichier", () => {
    expect(parseCloudinaryUrl("https://res.cloudinary.com/demo/video/upload/v1712/qrevent/events/videos/abc.mp4"))
      .toEqual({ resourceType: "video", publicId: "qrevent/events/videos/abc" });
    expect(parseCloudinaryUrl("https://res.cloudinary.com/demo/image/upload/c_limit,w_1024/v1/qrevent/events/x.jpg"))
      .toEqual({ resourceType: "image", publicId: "qrevent/events/x" });
    expect(parseCloudinaryUrl("https://exemple.com/a.jpg")).toBeNull();
  });
});
