import { fetchPublicArtist } from '../src/server/publicArtistService.js';
import { artistProfileUrl } from '../src/utils/artistProfileUrl.js';
import { artistSlug } from '../src/utils/artistSlug.js';
import { INITIAL_MUSICIANS } from '../src/data/mockData.js';

export function findApprovedLocalArtist(username) {
  const profile = INITIAL_MUSICIANS.find((artist) =>
    artist.foundingArtist === false &&
    artistSlug(artist) === username &&
    artist.portfolioConsent?.canCreatePortfolio === true &&
    artist.portfolioConsent?.publicAfterApproval === true &&
    artist.portfolioConsent?.approved === true
  );

  return profile ? { ...profile, username: artistSlug(profile) } : null;
}

function escapeHtml(value) {
  return String(value || '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');
}

export function websiteBaseUrl(request) {
  const host = request.headers.host || process.env.VERCEL_URL || 'localhost';
  const forwardedProtocol = request.headers['x-forwarded-proto']?.split(',')[0].trim();
  const protocol = forwardedProtocol || (host === 'localhost' || host.startsWith('localhost:') ? 'http' : 'https');
  return new URL(request.url, `${protocol}://${host}`).origin;
}

function cloudinaryImageUrl(value, baseUrl) {
  try {
    const image = new URL(value);
    if (image.protocol === 'https:' && image.hostname === 'res.cloudinary.com') {
      return image.toString();
    }
  } catch {
    // Use the site banner when the profile has no public Cloudinary photo.
  }
  return new URL('/suraag-banner.jpg', baseUrl).toString();
}

export function buildArtistPreviewHtml(artist, baseUrl) {
  const name = artist.stageName || artist.name || 'Suraag Artist';
  const bio = Array.isArray(artist.bio)
    ? artist.bio.filter(value => typeof value === 'string').join(' ')
    : artist.bio;
  const description = String(bio || artist.artistStatement || artist.musicalIdentity || artist.headline ||
    `Discover ${name}'s artistry on Suraag.`).slice(0, 300);
  const title = `${name} | Suraag`;
  const profileUrl = artistProfileUrl(artist.username, baseUrl);
  const imageUrl = cloudinaryImageUrl(artist.avatar, baseUrl);

  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${escapeHtml(title)}</title>
    <meta name="description" content="${escapeHtml(description)}" />
    <link rel="canonical" href="${escapeHtml(profileUrl)}" />
    <meta property="og:type" content="profile" />
    <meta property="og:site_name" content="SURAAG" />
    <meta property="og:locale" content="en_IN" />
    <meta property="og:title" content="${escapeHtml(title)}" />
    <meta property="og:description" content="${escapeHtml(description)}" />
    <meta property="og:url" content="${escapeHtml(profileUrl)}" />
    <meta property="og:image" content="${escapeHtml(imageUrl)}" />
    <meta property="og:image:secure_url" content="${escapeHtml(imageUrl)}" />
    <meta property="og:image:alt" content="${escapeHtml(name)} on Suraag" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${escapeHtml(title)}" />
    <meta name="twitter:description" content="${escapeHtml(description)}" />
    <meta name="twitter:image" content="${escapeHtml(imageUrl)}" />
  </head>
  <body></body>
</html>`;
}

function sendUnavailable(response, status, message) {
  response.setHeader('Content-Type', 'text/html; charset=utf-8');
  response.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0');
  response.setHeader('X-Robots-Tag', 'noindex, nofollow');
  response.status(status).send(`<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${escapeHtml(message)} — Suraag</title></head><body>${escapeHtml(message)}</body></html>`);
}

export default async function handler(request, response) {
  response.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0');

  if (request.method !== 'GET') {
    response.setHeader('Allow', 'GET');
    return response.status(405).send('Method not allowed');
  }

  const rawSlug = request.query.slug;
  const username = typeof rawSlug === 'string' ? rawSlug.replace(/\.html$/i, '') : '';
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(username)) {
    return sendUnavailable(response, 404, 'Artist profile not found');
  }

  const localArtist = findApprovedLocalArtist(username);
  try {
    const result = await fetchPublicArtist(username);
    if (result.status === 404) {
      if (localArtist) {
        response.setHeader('Content-Type', 'text/html; charset=utf-8');
        return response.status(200).send(buildArtistPreviewHtml(localArtist, websiteBaseUrl(request)));
      }
      return sendUnavailable(response, 404, 'Artist profile not found or not published');
    }
    if (result.status < 200 || result.status >= 300) {
      if (localArtist) {
        response.setHeader('Content-Type', 'text/html; charset=utf-8');
        return response.status(200).send(buildArtistPreviewHtml(localArtist, websiteBaseUrl(request)));
      }
      return sendUnavailable(response, result.status >= 500 ? 503 : result.status, 'Artist profile is temporarily unavailable');
    }
    const artist = result.body;
    response.setHeader('Content-Type', 'text/html; charset=utf-8');
    return response.status(200).send(buildArtistPreviewHtml(artist, websiteBaseUrl(request)));
  } catch (error) {
    console.error('Unable to fetch public artist preview from MongoDB:', error);
    if (localArtist) {
      response.setHeader('Content-Type', 'text/html; charset=utf-8');
      return response.status(200).send(buildArtistPreviewHtml(localArtist, websiteBaseUrl(request)));
    }
    return sendUnavailable(response, 503, 'Artist profile is temporarily unavailable');
  }
}
