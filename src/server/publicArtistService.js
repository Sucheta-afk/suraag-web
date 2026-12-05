import { getMongoDatabase } from './mongodb.js';
import { findPublicArtist, toPublicArtist } from './publicArtist.js';

const VALID_USERNAME = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export async function fetchPublicArtist(username, database) {
  if (typeof username !== 'string' || !VALID_USERNAME.test(username)) {
    return { status: 404, body: { error: 'Artist profile not found' } };
  }

  const db = database || await getMongoDatabase();
  const artist = await findPublicArtist(db, username);
  if (!artist) {
    return { status: 404, body: { error: 'Artist profile not found or not published' } };
  }

  return { status: 200, body: toPublicArtist(artist) };
}
