export function artistSlug(artist) {
  const canonicalUsername = artist.username || artist.slug;
  if (typeof canonicalUsername === 'string' && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(canonicalUsername)) {
    return canonicalUsername;
  }

  return (artist.stageName || artist.name || '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}
