import { fetchPublicArtist } from '../../../src/server/publicArtistService.js';
import { mapFoundingArtistProfiles } from '../../../src/server/foundingArtists.js';
import { toPublicArtist } from '../../../src/server/publicArtist.js';
import { findApprovedLocalArtist } from '../../../src/utils/localArtistProfile.js';

export default async function handler(request, response) {
  response.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0');

  if (request.method !== 'GET') {
    response.setHeader('Allow', 'GET');
    return response.status(405).json({ error: 'Method not allowed' });
  }

  const localProfile = findApprovedLocalArtist(request.query.slug);
  if (localProfile) {
    const [document] = mapFoundingArtistProfiles([localProfile]);
    return response.status(200).json(toPublicArtist(document));
  }

  try {
    const result = await fetchPublicArtist(request.query.slug);
    return response.status(result.status).json(result.body);
  } catch (error) {
    console.error('Unable to retrieve public artist profile from MongoDB:', error);
    return response.status(503).json({ error: 'Artist service is unavailable' });
  }
}
