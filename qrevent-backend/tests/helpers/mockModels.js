/**
 * Doubles de test pour les modèles Mongoose.
 *
 * Permet d'exécuter les tests d'API (Supertest) sans serveur MongoDB :
 * chaque modèle est remplacé par un constructeur factice dont les méthodes
 * statiques (find, findById, ...) sont des jest.fn() configurables par test.
 */

/** Requête Mongoose chaînable (populate/sort/lean/select) qui se résout en `result`. */
const query = (result) => {
  const q = {
    populate: jest.fn(() => q),
    sort: jest.fn(() => q),
    lean: jest.fn(() => q),
    select: jest.fn(() => q),
    collation: jest.fn(() => q),
    limit: jest.fn(() => q),
    skip: jest.fn(() => q),
    then: (resolve, reject) => Promise.resolve(result).then(resolve, reject),
    catch: (reject) => Promise.resolve(result).catch(reject),
  };
  return q;
};

/** Fabrique un modèle factice : `new Model(doc).save()` renvoie le document. */
const createMockModel = () => {
  const Model = jest.fn(function MockDocument(doc) {
    Object.assign(this, doc);
    this._id = this._id || "507f1f77bcf86cd7994390ff";
    this.save = jest.fn().mockResolvedValue(this);
    this.toObject = () => ({ ...doc, _id: this._id });
    Model.instances.push(this);
  });
  Model.instances = [];
  const statics = [
    "find", "findOne", "findById", "findByIdAndUpdate", "findByIdAndDelete",
    "findOneAndDelete", "deleteMany", "updateMany", "distinct", "countDocuments", "create",
    "aggregate", "insertMany", "updateOne", "findOneAndUpdate", "deleteOne", "exists", "populate",
  ];
  statics.forEach((name) => { Model[name] = jest.fn(() => query(null)); });
  Model.reset = () => {
    Model.mockClear();
    Model.instances = [];
    statics.forEach((name) => Model[name].mockReset().mockImplementation(() => query(null)));
  };
  return Model;
};

/** Tableau imitant un MongooseArray d'ObjectId (comparaison par toString). */
const idArray = (ids = []) => {
  const arr = ids.map((id) => ({ toString: () => String(id), _id: id }));
  const originalPush = arr.push.bind(arr);
  arr.push = (id) => originalPush({ toString: () => String(id), _id: id });
  arr.indexOf = (id) => arr.findIndex((x) => x.toString() === String(id));
  return arr;
};

module.exports = { query, createMockModel, idArray };
