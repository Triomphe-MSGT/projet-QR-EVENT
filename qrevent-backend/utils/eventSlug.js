/**
 * Adresse lisible d'un événement : /events/concert-jazz-douala au lieu de /events/64b0…e1.
 * Choisie une fois, elle ne change plus (même si l'événement est renommé) : un lien déjà envoyé reste valable.
 */
const crypto = require("crypto");

const MAX_LENGTH = 60;
// Mots déjà pris par les routes /api/events/…
const RESERVED = new Set(["organizer", "validate-qr", "cities", "past", "favorites", "feed", "history", "bulk-delete"]);

const isObjectId = (value) => /^[a-f0-9]{24}$/i.test(String(value));
const isSlug = (value) => /^[a-z0-9]+(-[a-z0-9]+)*$/.test(String(value)) && !isObjectId(value);

/** « Fête de l'Été ! » → « fete-de-l-ete » (coupé entre deux mots). */
const slugify = (text) => {
  const slug = String(text || "")
    .toLowerCase()
    .replace(/œ/g, "oe")
    .replace(/æ/g, "ae")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  if (slug.length <= MAX_LENGTH) return slug;
  return slug.slice(0, MAX_LENGTH + 1).replace(/-[^-]*$/, "").slice(0, MAX_LENGTH);
};

/** Nom + ville (si le nom ne la contient pas déjà). */
const baseSlug = ({ name, city }) => {
  const title = slugify(name) || "evenement";
  const place = slugify(city);
  const slug = place && !`-${title}-`.includes(`-${place}-`) ? slugify(`${title}-${place}`) : title;
  return RESERVED.has(slug) || isObjectId(slug) ? `evenement-${slug}` : slug;
};

/** Adresse libre pour cet événement. Privé : fin aléatoire, pour que personne ne devine qu'il existe. */
const uniqueSlug = async (event, Event) => {
  const base = baseSlug(event);
  if (event.visibility === "private") return `${base}-${crypto.randomBytes(4).toString("hex")}`;
  let slug = base;
  for (let n = 2; await Event.exists({ slug }); n += 1) slug = `${base}-${n}`;
  return slug;
};

/** Donne une adresse lisible aux événements créés avant cette fonction. Renvoie leur nombre. */
const ensureSlugs = async (Event) => {
  const events = await Event.find({ slug: null }).select("name city visibility").lean();
  for (const event of events) {
    const slug = await uniqueSlug(event, Event);
    await Event.updateOne({ _id: event._id, slug: null }, { $set: { slug } }, { timestamps: false });
  }
  return events.length;
};

module.exports = { slugify, baseSlug, uniqueSlug, ensureSlugs, isSlug, isObjectId };
