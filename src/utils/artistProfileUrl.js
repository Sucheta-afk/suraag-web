export function artistProfileUrl(username, baseUrl) {
  if (typeof username !== 'string' || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(username)) {
    throw new Error('Artist profile URL requires a canonical username');
  }

  const origin = new URL(baseUrl).origin;
  return new URL(`/${encodeURIComponent(username)}`, `${origin}/`).toString();
}
