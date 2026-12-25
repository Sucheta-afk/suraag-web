import { INITIAL_MUSICIANS } from '../data/mockData.js';
import { artistSlug } from './artistSlug.js';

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
