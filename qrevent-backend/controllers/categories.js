const mongoose = require("mongoose");
const Category = require("../models/category");
const EVENT_FIELDS = "title date";
const MSG_INVALID_ID = "ID invalide";
const MSG_NOT_FOUND = "Catégorie non trouvée";


// Vérification ID valide
const validateId = (id) => mongoose.Types.ObjectId.isValid(id);

const getAllCategories = async (req, res, next) => {
  try {
    // Liste légère : nom, icône, description et nombre d'événements (pas les événements eux-mêmes)
    const categories = await Category.find().sort({ name: 1 }).lean();
    res.json(categories.map(({ _id, __v, events, ...c }) => ({ ...c, id: String(_id), eventsCount: (events || []).length })));
  } catch (error) {
    next(error);
  }
};

const getCategoryById = async (req, res, next) => {
  try {
    if (!validateId(req.params.id)) {
      return res.status(400).json({ error: MSG_INVALID_ID });
    }

    const category = await Category.findById(req.params.id).populate(
      "events",
      EVENT_FIELDS
    );

    if (!category) {
      return res.status(404).json({ error: MSG_NOT_FOUND });
    }

    res.json(category);
  } catch (error) {
    next(error);
  }
};

const createCategory = async (req, res, next) => {
  try {
    const { name, emoji, icon, description } = req.body;

    const existing = await Category.findOne({ name: { $regex: `^${name}$`, $options: "i" } });
    if (existing) {
      return res.status(400).json({ error: "Cette catégorie existe déjà." });
    }

    const category = new Category({ name, emoji, icon, description });
    const saved = await category.save();

    res.status(201).json(saved);
  } catch (error) {
    next(error);
  }
};

const checkSimilarity = async (req, res, next) => {
  try {
    const { name } = req.body;
    if (!name) return res.status(400).json({ error: "Nom requis." });

    // Recherche de noms similaires (commençant par ou contenant le nom, insensible à la casse)
    const similar = await Category.find({
      name: { $regex: name, $options: "i" }
    }).limit(5);

    res.json({ similar });
  } catch (error) {
    next(error);
  }
};

const getCategoryByName = async (req, res, next) => {
  try {
    const category = await Category.findOne({ name: req.params.name }).populate(
      "events",
      EVENT_FIELDS
    );

    if (!category) {
      return res.status(404).json({ error: MSG_NOT_FOUND });
    }

    res.json(category);
  } catch (error) {
    next(error);
  }
};

const updateCategory = async (req, res, next) => {
  try {
    if (!validateId(req.params.id)) {
      return res.status(400).json({ error: MSG_INVALID_ID });
    }

    const { name, emoji, description } = req.body;

    // Vérifier si un autre document a déjà ce nom
    const existing = await Category.findOne({ name });
    if (existing && existing._id.toString() !== req.params.id) {
      return res.status(400).json({ error: "Cette catégorie existe déjà." });
    }

    const updated = await Category.findByIdAndUpdate(
      req.params.id,
      { name, emoji, description },
      { new: true, runValidators: true }
    );

    if (!updated) {
      return res.status(404).json({ error: MSG_NOT_FOUND });
    }

    res.json(updated);
  } catch (error) {
    next(error);
  }
};

const deleteCategory = async (req, res, next) => {
  try {
    if (!validateId(req.params.id)) {
      return res.status(400).json({ error: MSG_INVALID_ID });
    }

    const deleted = await Category.findByIdAndDelete(req.params.id);

    if (!deleted) {
      return res.status(404).json({ error: MSG_NOT_FOUND });
    }

    res.status(204).end();
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getAllCategories,
  getCategoryById,
  createCategory,
  updateCategory,
  deleteCategory,
  getCategoryByName,
  checkSimilarity,
};
