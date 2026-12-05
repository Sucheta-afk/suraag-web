const VALID_USERNAME = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export async function fetchPublicArtist(username) {
  if (!VALID_USERNAME.test(username)) {
    return { status: 404, body: { error: 'Artist profile not found' } };
  }

  const backendApiUrl = process.env.BACKEND_API_URL;
  if (!backendApiUrl) {
    throw new Error('BACKEND_API_URL is not configured');
  }

  let endpoint;
  try {
    endpoint = new URL(`/api/public/artists/${encodeURIComponent(username)}`, backendApiUrl);
  } catch {
    throw new Error('BACKEND_API_URL must be a valid absolute URL');
  }
  if (!['http:', 'https:'].includes(endpoint.protocol)) {
    throw new Error('BACKEND_API_URL must use HTTP or HTTPS');
  }

  const response = await fetch(endpoint, {
    headers: { Accept: 'application/json' },
    cache: 'no-store'
  });
  const contentType = response.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    throw new Error(`Artist backend returned a non-JSON response (${response.status})`);
  }

  return {
    status: response.status,
    body: await response.json()
  };
}
