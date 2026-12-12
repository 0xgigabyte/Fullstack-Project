// Register all documented models before collection or index initialization.
const models = [
  require('../models/User'), require('../models/Company'), require('../models/Contact'),
  require('../models/Lead'), require('../models/Activity'), require('../models/Campaign'),
  require('../models/CampaignAccount'), require('../models/Task'), require('../models/Notification'),
];

const initializeModels = async () => {
  const report = [];
  for (const model of models) {
    try {
      // MongoDB's createIndexes command creates a missing collection as well.
      // This remains additive and never drops existing data or indexes.
      await model.createIndexes();
    } catch (error) {
      const reason = error.code === 11000 ? 'Existing records violate a unique index' : error.message;
      throw new Error(`Could not initialize indexes for ${model.collection.collectionName}: ${reason}`);
    }
    const indexes = await model.collection.listIndexes().toArray();
    if (!indexes.some((index) => index.name === '_id_')) {
      throw new Error(`Collection ${model.collection.collectionName} is missing MongoDB's _id index`);
    }
    const existingIndexNames = new Set(indexes.map((index) => index.name));
    const declaredIndexes = model.schema.indexes();
    const missingIndexes = declaredIndexes.map(([keys, options]) => options.name || Object.entries(keys).map(([field, direction]) => `${field}_${direction}`).join('_'))
      .filter((name) => !existingIndexNames.has(name));
    if (missingIndexes.length) {
      throw new Error(`Collection ${model.collection.collectionName} is missing declared indexes: ${missingIndexes.join(', ')}`);
    }
    report.push({ collection: model.collection.collectionName, indexes: indexes.length });
  }
  return report;
};

module.exports = { models, initializeModels };
