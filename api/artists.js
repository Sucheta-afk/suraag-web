import { ARTIST_COLLECTION } from '../src/server/artistSchema.js';
import { getMongoDatabase } from '../src/server/mongodb.js';
import {
  PUBLIC_ARTIST_FILTER,
  PUBLIC_ARTIST_PROJECTION,
  toPublicArtist
} from '../src/server/publicArtist.js';

export default async function handler(request, response) {
  response.setHeader('Cache-Control', 'no-store');

  if (request.method !== 'GET') {
    response.setHeader('Allow', 'GET');
    return response.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const database = await getMongoDatabase();
    const artists = await database.collection(ARTIST_COLLECTION)
      .find(PUBLIC_ARTIST_FILTER, { projection: PUBLIC_ARTIST_PROJECTION })
      .toArray();
    return response.status(200).json({ artists: artists.map(toPublicArtist) });
  } catch (error) {
    console.error('Unable to retrieve artists:', error);
    return response.status(503).json({ error: 'Artist service is unavailable' });
  }
}
