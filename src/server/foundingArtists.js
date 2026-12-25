import { INITIAL_MUSICIANS } from '../data/mockData.js';
import { artistSlug } from '../utils/artistSlug.js';

const CLOUDINARY_HOST = 'res.cloudinary.com';
const VALID_SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const IDENTITY_FIELDS = ['_id', 'firebaseUid', 'email'];
const USERNAME_FIELD = 'username';
const CONTACT_FIELDS = ['email', 'phone', 'whatsapp'];
const SOCIAL_PERMISSION_FIELDS = [
  ['instagram', 'instagram'],
  ['youtube', 'youtube'],
  ['facebook', 'facebook'],
  ['otherSocialLinks', 'other']
];

function isNonEmptyString(value) {
  return typeof value === 'string' && value.trim().length > 0;
}

export function isCloudinaryAvatar(avatar) {
  if (!isNonEmptyString(avatar)) return false;

  try {
    const url = new URL(avatar.trim());
    return url.protocol === 'https:' && url.hostname === CLOUDINARY_HOST;
  } catch {
    return false;
  }
}

function slugify(value) {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

function asStrings(items) {
  return Array.isArray(items)
    ? items.filter(isNonEmptyString).map((item) => item.trim())
    : [];
}

function hasApprovedPublicPortfolio(document) {
  return document.profileData?.portfolioCreationConsent === true &&
    document.profileData?.portfolioVisibility === 'public';
}

function permittedProfileData(profile) {
  const profileData = { ...profile };
  delete profileData.portfolioConsent;
  delete profileData.portfolioCreationConsent;
  delete profileData.portfolioVisibility;
  delete profileData.existingPublicProfile;

  const explicitPermissions = new Set(asStrings(profile.contact?.publicDetails));
  const publicContactFields = [];
  const contact = {};

  for (const field of CONTACT_FIELDS) {
    if (explicitPermissions.has(field) && isNonEmptyString(profile.contact?.[field])) {
      contact[field] = profile.contact[field].trim();
      publicContactFields.push(field);
    }
  }

  const socialLinks = {};
  for (const [permission, field] of SOCIAL_PERMISSION_FIELDS) {
    const value = profile.socialLinks?.[field];
    if (!explicitPermissions.has(permission)) continue;
    if (typeof value === 'string' && value.trim()) {
      socialLinks[field] = value.trim();
      publicContactFields.push(permission);
    } else if (Array.isArray(value) && value.length > 0) {
      socialLinks[field] = value;
      publicContactFields.push(permission);
    }
  }

  profileData.contact = {
    ...contact,
    publicDetails: [...publicContactFields]
  };
  profileData.socialLinks = socialLinks;
  profileData.publicContactFields = [...publicContactFields];

  if (Array.isArray(profileData.videos)) {
    profileData.videos = profileData.videos.filter((video) => {
      const details = `${video?.platform ?? ''} ${video?.url ?? ''}`;
      return !/(instagram|youtube|youtu\.be|facebook|fb\.com)/i.test(details);
    });
  }

  return profileData;
}

export function mapFoundingArtistProfiles(profiles) {
  if (!Array.isArray(profiles)) {
    throw new Error('Founding artist source must be an array');
  }

  const sourceIds = new Set();
  const documents = profiles.map((profile, index) => {
    if (!profile || !isNonEmptyString(profile.id)) {
      throw new Error(`Profile at index ${index} must have a non-empty string id`);
    }
    if (!isNonEmptyString(profile.name)) {
      throw new Error(`Profile ${profile.id} must have a non-empty name`);
    }
    if (!isCloudinaryAvatar(profile.avatar)) {
      throw new Error(`Profile ${profile.id} must have a valid HTTPS Cloudinary avatar`);
    }
    if (sourceIds.has(profile.id)) {
      throw new Error(`Duplicate source profile id: ${profile.id}`);
    }
    sourceIds.add(profile.id);

    const sourceIdentity = slugify(profile.id);
    const sourceSlug = isNonEmptyString(profile.slug) ? profile.slug.trim() : '';
    const username = VALID_SLUG.test(sourceSlug)
      ? sourceSlug
      : artistSlug(profile);

    if (!sourceIdentity) {
      throw new Error(`Profile ${profile.id} has an unusable source id`);
    }
    if (!VALID_SLUG.test(username)) {
      throw new Error(`Profile ${profile.id} has an unusable username`);
    }

    const roles = [...new Set([profile.primaryRole, ...asStrings(profile.instruments)]
      .filter(isNonEmptyString)
      .map((role) => role.trim()))];
    const emailIdentity = slugify(sourceSlug || profile.name.trim());
    if (!emailIdentity) {
      throw new Error(`Profile ${profile.id} has an unusable email identity`);
    }

    const now = new Date();
    return {
      _id: `mockdata:${sourceIdentity}`,
      firebaseUid: `mockdata:${sourceIdentity}`,
      email: `${emailIdentity}@profiles.suraag.invalid`,
      username,
      name: isNonEmptyString(profile.stageName) ? profile.stageName.trim() : profile.name.trim(),
      bio: isNonEmptyString(profile.bio)
        ? profile.bio.trim()
        : isNonEmptyString(profile.musicalIdentity)
          ? profile.musicalIdentity.trim()
          : null,
      roles,
      genres: asStrings(profile.genres),
      photoUrl: profile.avatar.trim(),
      audioUrl: typeof profile.audioTracks?.[0]?.url === 'string'
        ? profile.audioTracks[0].url
        : null,
      audioTitle: typeof profile.audioTracks?.[0]?.title === 'string'
        ? profile.audioTracks[0].title
        : null,
      headline: typeof profile.headline === 'string' ? profile.headline : null,
      location: typeof profile.location === 'string' ? profile.location : null,
      profileData: {
        ...permittedProfileData(profile),
        ...(profile.portfolioConsent?.canCreatePortfolio === true &&
        profile.portfolioConsent?.approved === true
          ? {
            portfolioCreationConsent: true,
            portfolioVisibility: 'public'
          }
          : {})
      },
      createdAt: now,
      updatedAt: now
    };
  });

  for (const field of ['_id', 'firebaseUid', 'email', 'username']) {
    const values = documents.map((document) => document[field]);
    if (new Set(values).size !== values.length) {
      throw new Error(`Founding artist ${field} values must be unique`);
    }
  }

  return documents;
}

export function buildFoundingArtistDocuments(sourceProfiles = INITIAL_MUSICIANS) {
  const candidates = sourceProfiles.filter((profile) =>
    profile?.existingPublicProfile !== true &&
    profile?.foundingArtist !== false &&
    isCloudinaryAvatar(profile?.avatar)
  );
  if (candidates.length !== 28) {
    throw new Error(`Expected exactly 28 Cloudinary founding artists; found ${candidates.length}`);
  }
  return mapFoundingArtistProfiles(candidates);
}

export function planFoundingArtistMigration(documents, existingUsers, { publishApproved = false } = {}) {
  return documents.map((document) => {
    const identityUsers = existingUsers.filter((existing) =>
      IDENTITY_FIELDS.some((field) => existing[field] === document[field]));
    const usernameUsers = existingUsers.filter((existing) =>
      existing[USERNAME_FIELD] === document.username);

    if (identityUsers.length === 0 && usernameUsers.length === 0) {
      return { action: 'insert', document };
    }

    if (identityUsers.length !== 1) {
      return {
        action: 'reject',
        document,
        reason: identityUsers.length === 0
          ? 'username belongs to a different user'
          : 'identity keys point to multiple existing users'
      };
    }

    const existing = identityUsers[0];
    if (!IDENTITY_FIELDS.every((field) => existing[field] === document[field])) {
      const conflictingFields = IDENTITY_FIELDS.filter((field) =>
        existing[field] !== document[field]);
      return {
        action: 'reject',
        document,
        reason: `identity keys do not point to the same existing user (${conflictingFields.join(', ')})`
      };
    }

    const sourceId = document.profileData?.id;
    const importerFingerprintMatches = typeof sourceId === 'string' &&
      existing._id === `mockdata:${slugify(sourceId)}` &&
      existing.firebaseUid === existing._id &&
      existing.email === document.email &&
      existing.profileData?.id === sourceId &&
      isNonEmptyString(existing.name) &&
      existing.name === document.name &&
      isCloudinaryAvatar(existing.photoUrl) &&
      existing.photoUrl.trim() === document.photoUrl &&
      isCloudinaryAvatar(existing.profileData?.avatar) &&
      existing.profileData.avatar.trim() === document.photoUrl;

    if (!importerFingerprintMatches) {
      return {
        action: 'reject',
        document,
        reason: 'identity matches, but previous-importer source markers do not'
      };
    }

    if (usernameUsers.some((user) => user !== existing)) {
      return {
        action: 'reject',
        document,
        reason: 'canonical username belongs to a different user'
      };
    }

    const usernameMissing = existing.username === undefined || existing.username === null;
    if (!usernameMissing && (typeof existing.username !== 'string' || !VALID_SLUG.test(existing.username))) {
      return {
        action: 'reject',
        document,
        reason: 'verified previous-importer profile has an invalid existing username'
      };
    }

    const item = {
      action: 'existing',
      document,
      existingUsername: existing.username,
      reason: usernameMissing
        ? 'verified previous-importer profile has no username'
        : 'verified previous-importer profile; existing username preserved'
    };

    if (usernameMissing) {
      item.usernameUpdate = document.username;
      item.updateGuard = {
        name: existing.name,
        photoUrl: existing.photoUrl,
        'profileData.id': existing.profileData.id,
        'profileData.avatar': existing.profileData.avatar
      };
    }

    if ((publishApproved || hasApprovedPublicPortfolio(document)) && (
      existing.profileData?.portfolioCreationConsent !== true ||
      existing.profileData?.portfolioVisibility !== 'public'
    )) {
      item.publicationUpdate = {
        'profileData.portfolioCreationConsent': true,
        'profileData.portfolioVisibility': 'public'
      };
      item.publicationGuard = {
        'profileData.portfolioCreationConsent': Object.hasOwn(existing.profileData || {}, 'portfolioCreationConsent')
          ? existing.profileData.portfolioCreationConsent
          : { $exists: false },
        'profileData.portfolioVisibility': Object.hasOwn(existing.profileData || {}, 'portfolioVisibility')
          ? existing.profileData.portfolioVisibility
          : { $exists: false }
      };
    }

    return item;
  });
}

export async function runFoundingArtistMigration(users, documents, { dryRun = false, publishApproved = false } = {}) {
  const identities = documents.flatMap((document) => [
    ...IDENTITY_FIELDS.map((field) => ({ [field]: document[field] })),
    { [USERNAME_FIELD]: document.username }
  ]);
  const existingUsers = await users.find(
    { $or: identities },
    { projection: {
      _id: 1,
      firebaseUid: 1,
      email: 1,
      username: 1,
      name: 1,
      photoUrl: 1,
      'profileData.id': 1,
      'profileData.avatar': 1,
      'profileData.portfolioCreationConsent': 1,
      'profileData.portfolioVisibility': 1
    } }
  ).toArray();
  const plan = planFoundingArtistMigration(documents, existingUsers, { publishApproved });

  if (dryRun || plan.some((item) => item.action === 'reject')) {
    return { plan, inserted: 0, updatedUsernames: 0, published: 0 };
  }

  let inserted = 0;
  let updatedUsernames = 0;
  let published = 0;
  for (const item of plan) {
    try {
      if (item.action === 'insert') {
        const document = publishApproved && !hasApprovedPublicPortfolio(item.document)
          ? {
            ...item.document,
            profileData: {
              ...item.document.profileData,
              portfolioCreationConsent: true,
              portfolioVisibility: 'public'
            }
          }
          : item.document;
        await users.insertOne(document);
        inserted += 1;
        if (hasApprovedPublicPortfolio(document)) published += 1;
      } else if (item.usernameUpdate || item.publicationUpdate) {
        const update = {
          ...(item.usernameUpdate ? { username: item.usernameUpdate } : {}),
          ...(item.publicationUpdate || {})
        };
        const result = await users.updateOne(
          {
            _id: item.document._id,
            firebaseUid: item.document.firebaseUid,
            email: item.document.email,
            ...item.updateGuard,
            ...(item.usernameUpdate
              ? { $or: [{ username: { $exists: false } }, { username: null }] }
              : { username: item.existingUsername }),
            ...(item.publicationGuard || {})
          },
          { $set: update }
        );
        if (result.matchedCount !== 1) {
          throw new Error(
            `Verified founding profile ${item.document.username} changed during migration; refusing update`
          );
        }
        if (item.usernameUpdate) updatedUsernames += 1;
        if (item.publicationUpdate) published += 1;
      }
    } catch (error) {
      if (error?.code === 11000) {
        throw new Error(
          `Identity collision for ${item.document.username}; no existing profile fields were overwritten`,
          { cause: error }
        );
      }
      throw error;
    }
  }

  return { plan, inserted, updatedUsernames, published };
}
