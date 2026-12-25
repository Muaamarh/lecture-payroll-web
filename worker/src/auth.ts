/**
 * التحقق التشفيري من رمز Firebase ID Token (JWT RS256) باستخدام مفاتيح Google JWKS العامة.
 */

export interface VerifiedFirebaseToken {
  uid: string;
  email: string;
  name?: string;
}

interface JwkKey {
  kid: string;
  kty: string;
  alg?: string;
  n: string;
  e: string;
}

const JWKS_URL =
  'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com';

let cachedJwks: { keys: JwkKey[]; expiresAt: number } | null = null;

function base64UrlToUint8Array(input: string): Uint8Array {
  const padded = input.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(input.length / 4) * 4, '=');
  const raw = atob(padded);
  const bytes = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) {
    bytes[i] = raw.charCodeAt(i);
  }
  return bytes;
}

function decodeJsonSegment<T>(segment: string): T {
  const bytes = base64UrlToUint8Array(segment);
  const text = new TextDecoder().decode(bytes);
  return JSON.parse(text) as T;
}

async function fetchJwksKeys(): Promise<JwkKey[]> {
  if (cachedJwks && cachedJwks.expiresAt > Date.now()) {
    return cachedJwks.keys;
  }

  const res = await fetch(JWKS_URL);
  if (!res.ok) {
    throw new Error('Failed to fetch Google JWKS keys');
  }

  const data = (await res.json()) as { keys: JwkKey[] };
  cachedJwks = {
    keys: data.keys || [],
    expiresAt: Date.now() + 60 * 60 * 1000, // Cache for 1 hour
  };
  return cachedJwks.keys;
}

export async function verifyFirebaseIdToken(
  token: string,
  projectId: string,
): Promise<VerifiedFirebaseToken> {
  const parts = token.split('.');
  if (parts.length !== 3) {
    throw new Error('Malformed Firebase ID Token');
  }

  const [headerB64, payloadB64, signatureB64] = parts;
  const header = decodeJsonSegment<{ kid?: string; alg?: string }>(headerB64);
  if (header.alg !== 'RS256' || !header.kid) {
    throw new Error('Invalid token algorithm or missing kid');
  }

  const payload = decodeJsonSegment<{
    iss?: string;
    aud?: string;
    exp?: number;
    sub?: string;
    email?: string;
    name?: string;
  }>(payloadB64);

  const nowSec = Math.floor(Date.now() / 1000);
  if (!payload.exp || payload.exp <= nowSec) {
    throw new Error('Firebase ID Token expired');
  }
  if (payload.aud !== projectId) {
    throw new Error('Invalid token audience');
  }
  if (payload.iss !== `https://securetoken.google.com/${projectId}`) {
    throw new Error('Invalid token issuer');
  }
  if (!payload.sub || !payload.email) {
    throw new Error('Token missing subject or email');
  }

  const keys = await fetchJwksKeys();
  const matchedKey = keys.find((k) => k.kid === header.kid);
  if (!matchedKey) {
    throw new Error('Matching JWKS key not found');
  }

  const cryptoKey = await crypto.subtle.importKey(
    'jwk',
    {
      kty: matchedKey.kty,
      n: matchedKey.n,
      e: matchedKey.e,
      alg: 'RS256',
      ext: true,
    },
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
    false,
    ['verify'],
  );

  const signingInput = new TextEncoder().encode(`${headerB64}.${payloadB64}`);
  const signature = base64UrlToUint8Array(signatureB64);
  const valid = await crypto.subtle.verify(
    'RSASSA-PKCS1-v1_5',
    cryptoKey,
    signature.buffer as ArrayBuffer,
    signingInput,
  );

  if (!valid) {
    throw new Error('Invalid Firebase ID Token signature');
  }

  return {
    uid: payload.sub,
    email: payload.email.toLowerCase(),
    name: payload.name,
  };
}
