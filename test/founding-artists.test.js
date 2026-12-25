import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { INITIAL_MUSICIANS } from '../src/data/mockData.js';
import {
  buildFoundingArtistDocuments,
  isCloudinaryAvatar,
  mapFoundingArtistProfiles,
  planFoundingArtistMigration,
  runFoundingArtistMigration
} from '../src/server/foundingArtists.js';
import {
  findPublicArtist,
  isPublicArtist,
  PUBLIC_ARTIST_PROJECTION,
  publicArtistLookup,
  toPublicArtist
} from '../src/server/publicArtist.js';
import { artistProfileUrl } from '../src/utils/artistProfileUrl.js';
import { artistSlug } from '../src/utils/artistSlug.js';
import { findApprovedLocalArtist } from '../src/utils/localArtistProfile.js';
import { fetchPublicArtist } from '../src/server/publicArtistService.js';
import publicArtistHandler from '../api/public/artists/[slug].js';
import {
  buildArtistPreviewHtml,
  websiteBaseUrl
} from '../api/profile-preview.js';

test('maps all 28 Cloudinary founding artists to backend user documents', () => {
  assert.equal(INITIAL_MUSICIANS.length, 31);
  const users = buildFoundingArtistDocuments();

  assert.equal(users.length, 28);
  assert.equal(new Set(users.map((user) => user._id)).size, 28);
  assert.equal(new Set(users.map((user) => user.firebaseUid)).size, 28);
  assert.equal(new Set(users.map((user) => user.email)).size, 28);
  assert.equal(new Set(users.map((user) => user.username)).size, 28);

  for (const user of users) {
    assert.match(user._id, /^mockdata:/);
    assert.equal(user.firebaseUid, user._id);
    assert.match(user.email, /^[a-z0-9-]+@profiles\.suraag\.invalid$/);
    assert.equal(user.photoUrl.startsWith('https://res.cloudinary.com/'), true);
    assert.ok(user.createdAt instanceof Date);
    assert.ok(user.updatedAt instanceof Date);
    assert.equal('portfolioCreationConsent' in user.profileData, user.username === 'amogh-patil');
    assert.equal('portfolioVisibility' in user.profileData, user.username === 'amogh-patil');
    assert.equal('portfolioConsent' in user.profileData, false);
  }

  const sreenidhe = users.find((user) => user.name === 'V Sreenidhe');
  assert.equal(sreenidhe.username, 'v-sreenidhe');

  const sanmati = users.find((user) => user.name === 'Sanmati');
  assert.equal(sanmati.photoUrl.endsWith('icc_2025_2.jpg'), true);
  assert.equal(sanmati.photoUrl, sanmati.photoUrl.trim());

  const jayanti = INITIAL_MUSICIANS.find((artist) => artist.id === 'user-jayanti-jayaraman');
  assert.equal(jayanti.name, 'Jayanti Jayaram');
  assert.equal(jayanti.location, 'Bengaluru');
  assert.equal(jayanti.avatar, 'https://res.cloudinary.com/is5e91d6/image/upload/v1798219116/B7BFCBD3-9FF3-422F-AFD4-B76ADAB454E1.png');
  assert.deepEqual(jayanti.contact.publicDetails, ['instagram', 'youtube']);
  assert.equal(jayanti.contact.email, undefined);
  assert.equal(jayanti.contact.phone, undefined);
  assert.equal(jayanti.portfolioConsent.canCreatePortfolio, true);
  assert.equal(jayanti.portfolioConsent.publicAfterApproval, true);
  assert.equal(jayanti.portfolioConsent.approved, true);
  assert.equal(findApprovedLocalArtist('jayanti-jayaram').name, 'Jayanti Jayaram');
  assert.equal(findApprovedLocalArtist('unknown-artist'), null);
  assert.equal(users.some((user) => user.name === 'Jayanti Jayaram'), false);
  assert.equal(jayanti.foundingArtist, false);
});

test('includes the two existing public profiles in the 30-person founding roster', () => {
  const hitesh = INITIAL_MUSICIANS.find((artist) => artist.id === 'user-hitesh');
  const varadendra = INITIAL_MUSICIANS.find((artist) => artist.id === 'user-varadendra-simha');

  assert.equal(hitesh.name, 'Hitesh');
  assert.equal(hitesh.existingPublicProfile, true);
  assert.equal(varadendra.name, 'Varadendra Simha');
  assert.equal(varadendra.existingPublicProfile, true);
  assert.equal(buildFoundingArtistDocuments().some((artist) =>
    ['hitesh', 'varadendra-simha'].includes(artist.username)
  ), false);
});

test('publishes the approved Amogh Patil profile with only consented contact details', () => {
  const source = INITIAL_MUSICIANS.find((artist) => artist.id === 'user-amogh-patil');
  assert.ok(source);

  const [document] = mapFoundingArtistProfiles([source]);
  const artist = toPublicArtist(document);

  assert.equal(document.username, 'amogh-patil');
  assert.equal(artist.name, 'Amogh Patil');
  assert.equal(artist.location, 'Bengaluru');
  assert.deepEqual(artist.contact, {
    publicDetails: ['email', 'phone', 'instagram'],
    email: 'amoghppatil15@gmail.com',
    phone: '9686297126'
  });
  assert.deepEqual(artist.socialLinks, {
    instagram: 'https://www.instagram.com/amogh_1511/'
  });
  assert.equal(artist.portfolio[0].href, 'https://www.instagram.com/p/DWDoud3jk3p/');
  assert.equal(artist.portfolio[1].href, 'https://www.youtube.com/watch?v=UYRYc2IBwQs');
});

test('serves an approved non-founding artist preview from the local profile', () => {
  const artist = findApprovedLocalArtist('jayanti-jayaram');
  const html = buildArtistPreviewHtml(artist, 'https://suraag.example');

  assert.match(html, /https:\/\/suraag\.example\/jayanti-jayaram/);
  assert.match(html, /Jayanti Jayaram \| Suraag/);
  assert.match(html, /B7BFCBD3-9FF3-422F-AFD4-B76ADAB454E1\.png/);
  assert.doesNotMatch(html, /jayantiveenatcr@gmail\.com|9619781956/);
});

test('public artist API serves Jayanti by slug without a MongoDB profile record', async () => {
  const response = {
    headers: {},
    setHeader(name, value) {
      this.headers[name] = value;
    },
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    }
  };

  await publicArtistHandler({
    method: 'GET',
    query: { slug: 'jayanti-jayaram' }
  }, response);

  assert.equal(response.statusCode, 200);
  assert.equal(response.body.username, 'jayanti-jayaram');
  assert.equal(response.body.name, 'Jayanti Jayaram');
  assert.deepEqual(response.body.contact.publicDetails, ['instagram', 'youtube']);
  assert.equal('email' in response.body.contact, false);
  assert.equal('phone' in response.body.contact, false);
});

test('keeps only explicitly permitted contact and social values in profileData', () => {
  const source = {
    id: 'user-permission-test',
    name: 'Permission Test',
    stageName: 'Permission Test',
    avatar: 'https://res.cloudinary.com/example/image/upload/avatar.jpg',
    contact: {
      email: 'private@example.test',
      phone: 'approved phone',
      publicDetails: ['phone', 'instagram']
    },
    socialLinks: {
      instagram: 'https://instagram.com/approved',
      youtube: 'https://youtube.com/private'
    },
    portfolioConsent: {
      canCreatePortfolio: true,
      publicAfterApproval: true
    }
  };
  const [user] = mapFoundingArtistProfiles([source]);

  assert.deepEqual(user.profileData.contact, {
    phone: 'approved phone',
    publicDetails: ['phone', 'instagram']
  });
  assert.deepEqual(user.profileData.socialLinks, {
    instagram: 'https://instagram.com/approved'
  });
  assert.deepEqual(user.profileData.publicContactFields, ['phone', 'instagram']);
  assert.equal('email' in user.profileData.contact, false);
  assert.equal('youtube' in user.profileData.socialLinks, false);
  assert.equal('portfolioConsent' in user.profileData, false);
});

test('rejects missing names, invalid avatars, duplicate source ids, and duplicate usernames', () => {
  const source = INITIAL_MUSICIANS[0];

  assert.throws(
    () => mapFoundingArtistProfiles([{ ...source, name: '  ' }]),
    /non-empty name/
  );
  assert.throws(
    () => mapFoundingArtistProfiles([{ ...source, avatar: 'https://example.test/avatar.jpg' }]),
    /valid HTTPS Cloudinary avatar/
  );
  assert.throws(
    () => mapFoundingArtistProfiles([source, { ...source }]),
    /Duplicate source profile id/
  );
  assert.throws(
    () => mapFoundingArtistProfiles([
      { ...source, id: 'user-one', name: 'Name One', slug: undefined, stageName: 'Same Name' },
      { ...source, id: 'user-two', name: 'Name Two', slug: undefined, stageName: 'Same Name' }
    ]),
    /username values must be unique/
  );
});

test('recognizes previous-importer profiles and preserves valid existing usernames', () => {
  const [user] = mapFoundingArtistProfiles([INITIAL_MUSICIANS[0]]);
  const previousImport = { ...user, profileData: { ...user.profileData } };
  delete previousImport.username;
  const verified = planFoundingArtistMigration([user], [previousImport]);
  assert.equal(verified[0].action, 'existing');
  assert.equal(verified[0].usernameUpdate, user.username);

  const existingUsername = planFoundingArtistMigration([user], [{
    ...previousImport,
    username: 'preserved-existing-name'
  }]);
  assert.equal(existingUsername[0].action, 'existing');
  assert.equal(existingUsername[0].existingUsername, 'preserved-existing-name');
  assert.equal(existingUsername[0].usernameUpdate, undefined);

  const collision = planFoundingArtistMigration([user], [{
    _id: 'existing-app-user',
    firebaseUid: 'firebase-user',
    email: 'existing@example.test',
    username: user.username
  }]);
  assert.equal(collision[0].action, 'reject');
  assert.match(collision[0].reason, /username/);
});

test('dry-run reports its plan without inserting or updating users', async () => {
  const usersToImport = buildFoundingArtistDocuments();
  let inserted = 0;
  const users = {
    find() {
      return { toArray: async () => [] };
    },
    async insertOne() {
      inserted += 1;
    }
  };

  const result = await runFoundingArtistMigration(users, usersToImport, { dryRun: true });
  assert.equal(result.plan.length, 28);
  assert.ok(result.plan.every((item) => item.action === 'insert'));
  assert.equal(inserted, 0);
});

test('publishes approved profiles only when explicitly requested', async () => {
  const [user] = mapFoundingArtistProfiles([INITIAL_MUSICIANS[0]]);
  const privateInsertions = [];
  const privateUsers = {
    find() {
      return { toArray: async () => [] };
    },
    async insertOne(document) {
      privateInsertions.push(document);
    }
  };
  await runFoundingArtistMigration(privateUsers, [user]);
  assert.equal('portfolioCreationConsent' in privateInsertions[0].profileData, false);
  assert.equal('portfolioVisibility' in privateInsertions[0].profileData, false);

  const publicInsertions = [];
  const publicUsers = {
    find() {
      return { toArray: async () => [] };
    },
    async insertOne(document) {
      publicInsertions.push(document);
    }
  };
  const result = await runFoundingArtistMigration(publicUsers, [user], { publishApproved: true });

  assert.equal(result.published, 1);
  assert.equal(publicInsertions[0].profileData.portfolioCreationConsent, true);
  assert.equal(publicInsertions[0].profileData.portfolioVisibility, 'public');
});

test('publishes a profile with recorded individual approval without batch publication', async () => {
  const source = INITIAL_MUSICIANS.find((artist) => artist.id === 'user-amogh-patil');
  const [user] = mapFoundingArtistProfiles([source]);
  const inserted = [];
  const users = {
    find() {
      return { toArray: async () => [] };
    },
    async insertOne(document) {
      inserted.push(document);
    }
  };

  const result = await runFoundingArtistMigration(users, [user]);

  assert.equal(result.published, 1);
  assert.equal(inserted[0].profileData.portfolioCreationConsent, true);
  assert.equal(inserted[0].profileData.portfolioVisibility, 'public');
});

test('publishes only verified existing profiles and reports publication in dry-run', async () => {
  const [user] = mapFoundingArtistProfiles([INITIAL_MUSICIANS[0]]);
  const stored = { ...user, profileData: { ...user.profileData } };
  const updates = [];
  const users = {
    find() {
      return { toArray: async () => [{ ...stored, profileData: { ...stored.profileData } }] };
    },
    async updateOne(filter, update) {
      updates.push({ filter, update });
      for (const [path, value] of Object.entries(update.$set)) {
        const [root, field] = path.split('.');
        if (root === 'profileData') stored.profileData[field] = value;
        else stored[root] = value;
      }
      return { matchedCount: 1 };
    },
    async insertOne() {
      assert.fail('A verified existing profile must not be reinserted');
    }
  };

  const dryRun = await runFoundingArtistMigration(users, [user], {
    dryRun: true,
    publishApproved: true
  });
  assert.equal(dryRun.plan[0].publicationUpdate['profileData.portfolioVisibility'], 'public');
  assert.equal(dryRun.published, 0);
  assert.equal(updates.length, 0);
  assert.equal(stored.profileData.portfolioVisibility, undefined);

  const result = await runFoundingArtistMigration(users, [user], { publishApproved: true });
  assert.equal(result.published, 1);
  assert.deepEqual(updates[0].update, {
    $set: {
      'profileData.portfolioCreationConsent': true,
      'profileData.portfolioVisibility': 'public'
    }
  });
  assert.deepEqual(updates[0].filter['profileData.portfolioCreationConsent'], { $exists: false });
  assert.deepEqual(updates[0].filter['profileData.portfolioVisibility'], { $exists: false });
  assert.equal(stored.profileData.portfolioCreationConsent, true);
  assert.equal(stored.profileData.portfolioVisibility, 'public');
});

test('inserts once, then recognizes the exact profile on a rerun', async () => {
  const [user] = mapFoundingArtistProfiles([INITIAL_MUSICIANS[0]]);
  const stored = [];
  const users = {
    find() {
      return { toArray: async () => stored.map((item) => ({ ...item })) };
    },
    async insertOne(document) {
      stored.push(document);
    }
  };

  const first = await runFoundingArtistMigration(users, [user]);
  const second = await runFoundingArtistMigration(users, [user]);

  assert.equal(first.inserted, 1);
  assert.equal(second.inserted, 0);
  assert.equal(second.plan[0].action, 'existing');
  assert.equal(second.updatedUsernames, 0);
  assert.equal(stored.length, 1);
});

test('reconciles only a missing username on a verified previous-importer profile', async () => {
  const [user] = mapFoundingArtistProfiles([INITIAL_MUSICIANS[0]]);
  const existing = { ...user, profileData: { ...user.profileData } };
  delete existing.username;
  const updates = [];
  let inserted = 0;
  const users = {
    find() {
      return { toArray: async () => [existing] };
    },
    async updateOne(filter, update) {
      updates.push({ filter, update });
      return { matchedCount: 1 };
    },
    async insertOne() {
      inserted += 1;
    }
  };

  const result = await runFoundingArtistMigration(users, [user]);
  assert.equal(result.plan[0].action, 'existing');
  assert.equal(result.updatedUsernames, 1);
  assert.equal(inserted, 0);
  assert.deepEqual(updates[0].update, { $set: { username: user.username } });
  assert.equal(updates[0].filter._id, user._id);
  assert.equal(updates[0].filter.firebaseUid, user.firebaseUid);
  assert.equal(updates[0].filter.email, user.email);
  assert.equal(updates[0].filter['profileData.id'], user.profileData.id);
  assert.equal(updates[0].filter['profileData.avatar'], existing.profileData.avatar);
});

test('does not insert any profiles when a collision is found', async () => {
  const [user] = mapFoundingArtistProfiles([INITIAL_MUSICIANS[0]]);
  let inserted = 0;
  const users = {
    find() {
      return {
        toArray: async () => [{
          _id: 'unrelated-user',
          firebaseUid: 'unrelated-firebase-uid',
          email: 'unrelated@example.test',
          username: user.username
        }]
      };
    },
    async insertOne() {
      inserted += 1;
    }
  };

  const result = await runFoundingArtistMigration(users, [user]);
  assert.equal(result.plan[0].action, 'reject');
  assert.equal(result.inserted, 0);
  assert.equal(inserted, 0);
});

test('public artist responses only include explicitly visible contact fields', () => {
  const artist = toPublicArtist({
    username: 'permission-test',
    email: 'private@example.test',
    contact: {
      email: 'public@example.test',
      phone: 'private-phone',
      whatsapp: 'public-whatsapp',
      publicDetails: ['email', 'whatsapp', 'instagram']
    },
    profileData: {
      portfolioCreationConsent: true,
      portfolioVisibility: 'public',
      contact: {
        email: 'public@example.test',
        phone: 'private-phone',
        whatsapp: 'public-whatsapp',
        publicDetails: ['email', 'whatsapp', 'instagram']
      },
      artistStatement: 'A public artist statement',
      musicalTraining: {
        style: 'Classical',
        privateNotes: 'do not expose',
        gurus: [{ name: 'Public Guru', style: 'Vocal', privateEmail: 'hidden@example.test' }]
      },
      socialLinks: {
        instagram: [{ name: 'Instagram', url: 'https://instagram.com/public', privateToken: 'hidden' }],
        youtube: 'https://youtube.com/private'
      },
      privateNotes: 'must not be returned'
    }
  });

  assert.deepEqual(artist.contact, {
    publicDetails: ['email', 'whatsapp', 'instagram'],
    email: 'public@example.test',
    whatsapp: 'public-whatsapp'
  });
  assert.equal(artist.username, 'permission-test');
  assert.equal(artist.artistStatement, 'A public artist statement');
  assert.equal('email' in artist, false);
  assert.equal('privateNotes' in artist, false);
  assert.equal('portfolioCreationConsent' in artist, false);
  assert.equal('portfolioVisibility' in artist, false);
  assert.deepEqual(artist.musicalTraining, {
    style: 'Classical',
    gurus: [{ name: 'Public Guru', style: 'Vocal' }]
  });
  assert.deepEqual(artist.socialLinks, {
    instagram: [{ n: 'Instagram', u: 'https://instagram.com/public' }]
  });
  assert.equal('phone' in artist.contact, false);
  assert.equal('_id' in artist, false);
  assert.equal('portfolioConsent' in artist, false);
});

test('requires explicit publication consent and queries by canonical username', async () => {
  const privateArtist = {
    username: 'private-artist',
    profileData: { portfolioCreationConsent: true, portfolioVisibility: 'private' }
  };
  assert.equal(isPublicArtist(privateArtist), false);
  assert.throws(() => toPublicArtist(privateArtist), /unpublished artist profile/);
  assert.deepEqual(publicArtistLookup('founding-artist'), {
    username: 'founding-artist',
    'profileData.portfolioCreationConsent': true,
    'profileData.portfolioVisibility': 'public'
  });

  let lookup;
  const database = {
    collection(name) {
      assert.equal(name, 'users');
      return {
        async findOne(query, options) {
          lookup = query;
          assert.deepEqual(options.projection, PUBLIC_ARTIST_PROJECTION);
          return { username: 'founding-artist', profileData: {
            portfolioCreationConsent: true,
            portfolioVisibility: 'public'
          } };
        }
      };
    }
  };
  const artist = await findPublicArtist(database, 'founding-artist');
  assert.equal(artist.username, 'founding-artist');
  assert.deepEqual(lookup, publicArtistLookup('founding-artist'));
});

test('builds profile links from the canonical username for all founding artists', () => {
  const artists = buildFoundingArtistDocuments();
  const importableProfiles = INITIAL_MUSICIANS.filter(artist =>
    artist.existingPublicProfile !== true &&
    artist.foundingArtist !== false &&
    isCloudinaryAvatar(artist.avatar)
  );
  assert.equal(artists.length, 28);
  assert.equal(artists.length, importableProfiles.length);
  assert.equal(new Set(artists.map(artist => artist.username)).size, 28);
  for (let index = 0; index < artists.length; index += 1) {
    const artist = artists[index];
    assert.equal(artistSlug(importableProfiles[index]), artist.username);
    assert.equal(isPublicArtist(artist), artist.username === 'amogh-patil');
    const publishedRecord = {
      ...artist,
      profileData: {
        ...artist.profileData,
        portfolioCreationConsent: true,
        portfolioVisibility: 'public'
      }
    };
    const publicProfile = toPublicArtist(publishedRecord);
    assert.equal(publicProfile.username, artist.username);
    assert.equal('_id' in publicProfile, false);
    assert.equal('firebaseUid' in publicProfile, false);
    assert.equal('email' in publicProfile, false);
    assert.equal(
      artistProfileUrl(artist.username, 'https://profiles.example.test/base'),
      `https://profiles.example.test/${artist.username}`
    );
  }
});

test('server-rendered social metadata uses the canonical dynamic profile URL and escapes content', () => {
  const html = buildArtistPreviewHtml({
    username: 'new-artist',
    name: 'New <Artist>',
    primaryRole: 'Vocalist',
    bio: 'An &amp; artist bio',
    avatar: 'https://res.cloudinary.com/suraag/image/upload/profile.jpg'
  }, 'https://suraag.example');

  assert.match(html, /https:\/\/suraag\.example\/new-artist/);
  assert.match(html, /<title>New &lt;Artist&gt; \| Suraag<\/title>/);
  assert.match(html, /An &amp;amp; artist bio/);
  assert.match(html, /https:\/\/res\.cloudinary\.com\/suraag\/image\/upload\/profile\.jpg/);
  assert.doesNotMatch(html, /portfolioCreationConsent|portfolioVisibility/);
});

test('social preview URLs use the active Vercel host', () => {
  assert.equal(websiteBaseUrl({
    url: '/api/profile-preview?slug=artist',
    headers: { host: 'artist-site.vercel.app' }
  }), 'https://artist-site.vercel.app');
  assert.equal(websiteBaseUrl({
    url: '/api/profile-preview?slug=artist',
    headers: { host: 'localhost:3000' }
  }), 'http://localhost:3000');
});

test('Vercel SPA fallbacks do not rewrite API paths to the homepage', () => {
  const { rewrites } = JSON.parse(readFileSync(new URL('../vercel.json', import.meta.url), 'utf8'));

  assert.equal(rewrites.some(rule => rule.source === '/(.*)' && rule.destination === '/index.html'), false);
  assert.ok(rewrites.some(rule => rule.source === '/:slug' && rule.destination === '/index.html'));
  assert.ok(rewrites.some(rule => rule.source === '/artist/:slug' && rule.destination === '/index.html'));
});

test('public artist service reads and serializes a published MongoDB profile', async () => {
  let lookup;
  const database = {
    collection(name) {
      assert.equal(name, 'users');
      return {
        async findOne(query, options) {
          lookup = { query, options };
          return {
            username: 'canonical-artist',
            profileData: {
              portfolioCreationConsent: true,
              portfolioVisibility: 'public',
              stageName: 'Canonical Artist',
              bio: 'A public artist bio'
            }
          };
        }
      };
    }
  };

  const result = await fetchPublicArtist('canonical-artist', database);

  assert.equal(result.status, 200);
  assert.equal(result.body.username, 'canonical-artist');
  assert.equal(result.body.name, 'Canonical Artist');
  assert.deepEqual(lookup.query, publicArtistLookup('canonical-artist'));
  assert.deepEqual(lookup.options.projection, PUBLIC_ARTIST_PROJECTION);
});

test('public artist service returns 404 for missing or unpublished profiles', async () => {
  const database = {
    collection() {
      return { findOne: async () => null };
    }
  };

  assert.deepEqual(await fetchPublicArtist('missing-artist', database), {
    status: 404,
    body: { error: 'Artist profile not found or not published' }
  });
  assert.deepEqual(await fetchPublicArtist('../invalid', database), {
    status: 404,
    body: { error: 'Artist profile not found' }
  });
});
