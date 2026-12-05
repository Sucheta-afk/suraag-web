import { ARTIST_COLLECTION } from './artistSchema.js';

export const PUBLIC_ARTIST_FILTER = Object.freeze({
  'profileData.portfolioCreationConsent': true,
  'profileData.portfolioVisibility': 'public'
});

const PUBLIC_PROFILE_PATHS = [
  'stageName',
  'name',
  'primaryRole',
  'avatar',
  'bio',
  'artistNumber',
  'location',
  'headline',
  'artistStatement',
  'musicalIdentity',
  'instruments',
  'genres',
  'specialisations',
  'skills.name',
  'musicalTraining.style',
  'musicalTraining.yearsOfPractice',
  'musicalTraining.institutions',
  'musicalTraining.gurus.name',
  'musicalTraining.gurus.style',
  'parampara.n',
  'parampara.r',
  'journey.title',
  'journey.detail',
  'journey.year',
  'journey.description',
  'experiences.role',
  'experiences.title',
  'experiences.organization',
  'experiences.description',
  'experiences.year',
  'portfolio.title',
  'portfolio.subtitle',
  'portfolio.href',
  'audioTracks.title',
  'audioTracks.url',
  'audioTracks.audioUrl',
  'audioTracks.genre',
  'audioTracks.duration',
  'videos.title',
  'videos.name',
  'videos.platform',
  'videos.url',
  'videos.description',
  'achievements',
  'availability',
  'openToGigs',
  'gigTypes',
  'contact.publicDetails',
  'contact.email',
  'contact.phone',
  'contact.whatsapp',
  'socialLinks.instagram',
  'socialLinks.youtube',
  'socialLinks.facebook',
  'socialLinks.other'
];

export const PUBLIC_ARTIST_PROJECTION = Object.freeze({
  _id: 0,
  username: 1,
  name: 1,
  bio: 1,
  roles: 1,
  photoUrl: 1,
  'profileData.portfolioCreationConsent': 1,
  'profileData.portfolioVisibility': 1,
  ...Object.fromEntries(PUBLIC_PROFILE_PATHS.map(path => [`profileData.${path}`, 1])),
  'contact.publicDetails': 1,
  'contact.email': 1,
  'contact.phone': 1,
  'contact.whatsapp': 1
});

const CONTACT_FIELDS = ['email', 'phone', 'whatsapp'];
const SOCIAL_FIELDS = ['instagram', 'youtube', 'facebook', 'other'];
const PROFILE_FIELDS = [
  'artistNumber',
  'location',
  'headline',
  'artistStatement',
  'musicalIdentity',
  'instruments',
  'genres',
  'specialisations',
  'skills',
  'musicalTraining',
  'parampara',
  'journey',
  'experiences',
  'portfolio',
  'audioTracks',
  'videos',
  'achievements',
  'availability',
  'openToGigs',
  'gigTypes'
];

function strings(value) {
  if (!Array.isArray(value)) return [];
  return value
    .map(item => typeof item === 'string' ? item.trim() : item?.name?.trim())
    .filter(Boolean);
}

function isHttpUrl(value) {
  if (typeof value !== 'string') return false;
  try {
    return ['http:', 'https:'].includes(new URL(value).protocol);
  } catch {
    return false;
  }
}

function pick(value, fields) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return undefined;
  const result = {};
  for (const field of fields) {
    const fieldValue = value[field];
    if (['url', 'href', 'audioUrl', 'u'].includes(field) && !isHttpUrl(fieldValue)) {
      continue;
    }
    if (['string', 'number', 'boolean'].includes(typeof fieldValue)) {
      result[field] = fieldValue;
    }
  }
  return result;
}

function mapItems(value, fields) {
  if (!Array.isArray(value)) return undefined;
  return value
    .filter(item => item && typeof item === 'object' && !Array.isArray(item))
    .map(item => pick(item, fields))
    .filter(item => Object.keys(item).length > 0);
}

function publicContact(profile, artist) {
  const contact = profile.contact || artist.contact || {};
  const allowed = new Set(strings(contact.publicDetails));
  const result = { publicDetails: [...allowed].filter(field =>
    CONTACT_FIELDS.includes(field) || SOCIAL_FIELDS.includes(field)
  ) };

  for (const field of CONTACT_FIELDS) {
    if (allowed.has(field) && typeof contact[field] === 'string') {
      result[field] = contact[field];
    }
  }

  return result;
}

function publicSocialLinks(profile, allowed) {
  const links = profile.socialLinks;
  if (!links || typeof links !== 'object') return undefined;

  const safeLinks = value => {
    if (typeof value === 'string') return isHttpUrl(value) ? value : undefined;
    if (!Array.isArray(value)) return undefined;
    return value
      .filter(link => link && typeof link === 'object')
      .map(link => {
        const selected = pick(link, ['name', 'n', 'url', 'u']);
        const url = selected?.url || selected?.u;
        const name = selected?.name || selected?.n;
        return isHttpUrl(url) && name ? { n: name, u: url } : undefined;
      })
      .filter(Boolean);
  };

  if (Array.isArray(links)) {
    return links
      .filter(link => link && typeof link === 'object')
      .filter(link => {
        const name = String(link?.name || link?.n || '').toLowerCase();
        const permission = SOCIAL_FIELDS.includes(name) ? name : 'other';
        return allowed.has(permission);
      })
      .map(link => safeLinks([link])?.[0])
      .filter(Boolean);
  }

  const result = {};
  for (const field of SOCIAL_FIELDS) {
    if (!allowed.has(field)) continue;
    const value = safeLinks(links[field]);
    if (value !== undefined) result[field] = value;
  }
  return result;
}

function publicTraining(training) {
  if (!training || typeof training !== 'object') return undefined;
  const result = pick(training, ['style', 'yearsOfPractice', 'institutions']);
  if (Array.isArray(training.institutions)) result.institutions = strings(training.institutions);
  const gurus = mapItems(training.gurus, ['name', 'style']);
  if (gurus) result.gurus = gurus;
  return result;
}

export function publicArtistLookup(username) {
  return {
    username,
    ...PUBLIC_ARTIST_FILTER
  };
}

export function isPublicArtist(artist) {
  return artist?.profileData?.portfolioCreationConsent === true &&
    artist.profileData.portfolioVisibility === 'public';
}

export async function findPublicArtist(database, username) {
  return database.collection(ARTIST_COLLECTION).findOne(
    publicArtistLookup(username),
    { projection: PUBLIC_ARTIST_PROJECTION }
  );
}

export function toPublicArtist(artist) {
  if (!isPublicArtist(artist)) {
    throw new Error('Cannot serialize an unpublished artist profile');
  }

  const profile = artist.profileData || artist;
  const contact = publicContact(profile, artist);
  const allowedSocials = new Set(contact.publicDetails.filter(field =>
    SOCIAL_FIELDS.includes(field)
  ));
  const result = {
    username: artist.username,
    name: profile.stageName || profile.name || artist.name,
    stageName: profile.stageName || profile.name || artist.name,
    primaryRole: profile.primaryRole || artist.primaryRole || artist.roles?.[0],
    avatar: profile.avatar || artist.photoUrl || artist.avatar,
    bio: profile.bio ?? artist.bio,
    contact,
    socialLinks: publicSocialLinks(profile, allowedSocials)
  };

  for (const field of PROFILE_FIELDS) {
    const value = profile[field] ?? artist[field];
    if (value !== undefined && value !== null) result[field] = value;
  }

  if (result.instruments) result.instruments = strings(result.instruments);
  if (result.genres) result.genres = strings(result.genres);
  if (result.specialisations) result.specialisations = strings(result.specialisations);
  if (result.skills) {
    result.skills = Array.isArray(result.skills)
      ? result.skills.map(skill => typeof skill === 'string' ? { name: skill } : pick(skill, ['name']))
        .filter(skill => skill?.name)
      : [];
  }
  if (profile.musicalTraining || artist.musicalTraining) {
    result.musicalTraining = publicTraining(profile.musicalTraining || artist.musicalTraining);
  }
  result.parampara = mapItems(profile.parampara || artist.parampara, ['n', 'r']);
  result.journey = mapItems(profile.journey || artist.journey, ['title', 'detail', 'year', 'description']);
  result.experiences = mapItems(profile.experiences || artist.experiences, [
    'role', 'title', 'organization', 'description', 'year'
  ]);
  result.portfolio = mapItems(profile.portfolio || artist.portfolio, ['title', 'subtitle', 'href']);
  result.audioTracks = mapItems(profile.audioTracks || artist.audioTracks, [
    'title', 'url', 'audioUrl', 'genre', 'duration'
  ]);
  result.videos = mapItems(profile.videos || artist.videos, ['title', 'name', 'platform', 'url', 'description']);
  result.achievements = strings(profile.achievements || artist.achievements);
  result.gigTypes = strings(profile.gigTypes || artist.gigTypes);

  return Object.fromEntries(Object.entries(result).filter(([, value]) => value !== undefined));
}
