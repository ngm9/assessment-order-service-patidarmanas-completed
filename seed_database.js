// MongoDB initialization script executed inside the mongo container

// Switch to the target database
const dbName = 'utkrusht';
const appDb = db.getSiblingDB(dbName);

// Create application user with readWrite role
appDb.createUser({
  user: 'ut_user',
  pwd: 'ut_password',
  roles: [
    { role: 'readWrite', db: dbName }
  ]
});

// Create collections with a subtly inefficient schema (no explicit indexes here)
if (!appDb.getCollectionNames().includes('orders')) {
  appDb.createCollection('orders');
}

if (!appDb.getCollectionNames().includes('order_processing_logs')) {
  appDb.createCollection('order_processing_logs');
}

// Seed realistic sample data
const orders = [];

// Create a mix of PENDING, PROCESSING, COMPLETED orders for several users
const userIds = ['user-1', 'user-2', 'user-3', 'user-4', 'user-5'];
const statuses = ['PENDING', 'PROCESSING', 'COMPLETED'];

for (let i = 0; i < 2000; i++) {
  const userId = userIds[i % userIds.length];
  const status = statuses[i % statuses.length];

  const items = [];
  for (let j = 0; j < 5; j++) {
    items.push({
      assessmentId: 'assessment-' + ((i + j) % 50),
      title: 'Skill Assessment #' + ((i + j) % 50),
      price: 10 + ((i + j) % 5),
      category: ['backend', 'frontend', 'devops', 'ml'][(i + j) % 4],
      metadata: {
        difficulty: ['easy', 'medium', 'hard'][(i + j) % 3],
        tags: ['javascript', 'nodejs', 'mongodb', 'system-design'],
        // Some arbitrary nested metadata
        context: {
          track: 'fullstack',
          attemptNumber: (i % 3) + 1,
          notes: 'Auto-generated seed data for performance testing.'
        }
      }
    });
  }

  const createdAt = new Date(Date.now() - (i % 30) * 24 * 60 * 60 * 1000);

  orders.push({
    userId: userId,
    status: status,
    totalAmount: items.reduce((sum, item) => sum + item.price, 0),
    items: items,
    metadata: {
      source: 'seed',
      batch: 'initial',
      notes: 'Order used for simulating assessment purchases.'
    },
    createdAt: createdAt,
    updatedAt: createdAt
  });
}

if (orders.length > 0) {
  appDb.orders.insertMany(orders);
}

// A few initial processing logs to make queries slightly more complex
const sampleOrder = appDb.orders.findOne({});
if (sampleOrder) {
  appDb.order_processing_logs.insertMany([
    {
      orderId: String(sampleOrder._id),
      fromStatus: 'PENDING',
      toStatus: 'PROCESSING',
      note: 'Initial processing started.',
      createdAt: new Date()
    },
    {
      orderId: String(sampleOrder._id),
      fromStatus: 'PROCESSING',
      toStatus: 'COMPLETED',
      note: 'Initial processing completed.',
      createdAt: new Date()
    }
  ]);
}
