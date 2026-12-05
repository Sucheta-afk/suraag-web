import 'dotenv/config';
import { MongoClient } from 'mongodb';

const clientCacheKey = '__suraagMongoClientPromise';

export async function getMongoDatabase() {
  const uri = process.env.MONGODB_URI;
  const databaseName = process.env.MONGODB_DATABASE || 'musician_app';

  if (!uri) {
    throw new Error('MONGODB_URI is not configured');
  }

  let cached = globalThis[clientCacheKey];

  if (!cached || cached.uri !== uri) {
    const client = new MongoClient(uri);
    const promise = client.connect().catch((error) => {
      if (globalThis[clientCacheKey]?.promise === promise) {
        delete globalThis[clientCacheKey];
      }

      throw error;
    });

    cached = { uri, promise };
    globalThis[clientCacheKey] = cached;
  }

  const client = await cached.promise;
  return client.db(databaseName);
}
