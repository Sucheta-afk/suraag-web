import { buildFoundingArtistDocuments } from '../src/server/foundingArtists.js';

const preview = buildFoundingArtistDocuments().map((artist) => ({
  name: artist.stageName || artist.name,
  id: artist._id,
  username: artist.username,
  email: artist.email,
  photoUrl: artist.photoUrl
}));

console.table(preview);
