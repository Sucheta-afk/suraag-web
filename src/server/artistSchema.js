export const ARTIST_COLLECTION = 'users';

export const ARTIST_COLLECTION_VALIDATOR = {
  $jsonSchema: {
    bsonType: 'object',
    required: ['artistId', 'userId', 'slug', 'name', 'avatar'],
    properties: {
      artistId: { bsonType: 'string' },
      legacyId: { bsonType: 'string' },
      userId: { bsonType: ['string', 'null'] },
      slug: { bsonType: 'string' },
      name: { bsonType: 'string' },
      stageName: { bsonType: 'string' },
      avatar: { bsonType: 'string' },
      bio: { bsonType: ['string', 'array'] },
      genres: { bsonType: 'array' },
      instruments: { bsonType: 'array' },
      musicalTraining: { bsonType: 'object' },
      notablePerformances: { bsonType: 'array' },
      socialLinks: { bsonType: ['object', 'array'] },
      contact: { bsonType: 'object' },
      portfolioConsent: { bsonType: 'object' }
    },
    additionalProperties: true
  }
};

export function validateArtistDocument(artist) {
  const requiredStrings = ['artistId', 'legacyId', 'slug', 'name', 'stageName', 'avatar'];

  for (const field of requiredStrings) {
    if (typeof artist[field] !== 'string' || !artist[field].trim()) {
      throw new Error(`Artist document requires a non-empty ${field}`);
    }
  }

  if (artist.userId !== null && typeof artist.userId !== 'string') {
    throw new Error('Artist document userId must be a string or null');
  }
}
