const jwksCache = new Map();
const JWKS_CACHE_MS = 5 * 60 * 1000;

export async function onRequest(context) {
  const siteMode = String(context.env.CABIN_MODE || '').trim().toLowerCase();

  if (siteMode === 'friends') {
    return context.next();
  }
  if (siteMode !== 'laura') {
    return new Response('A configuração da cabana está incompleta.', { status: 503 });
  }

  const teamDomain = String(context.env.CF_ACCESS_TEAM_DOMAIN || '').trim().replace(/\/+$/, '');
  const audience = String(context.env.CF_ACCESS_AUD || '').trim();
  const allowedEmails = String(context.env.ALLOWED_EMAILS || '')
    .split(',')
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean);

  if (!teamDomain || !audience || !allowedEmails.length) {
    return new Response('A proteção da cabana ainda não está configurada.', { status: 503 });
  }

  const token = context.request.headers.get('cf-access-jwt-assertion');
  if (!token) return new Response('Acesso não autorizado.', { status: 403 });

  let claims;
  try {
    claims = await verifyAccessToken(token, teamDomain, audience);
  } catch (error) {
    console.error('Não foi possível validar a sessão Cloudflare Access.', error);
    return new Response('Não foi possível validar o acesso.', { status: 403 });
  }

  const email = String(claims.email || '').trim().toLowerCase();
  if (!email || !allowedEmails.includes(email)) {
    return new Response('Este email não tem acesso à cabana.', { status: 403 });
  }

  return context.next();
}

async function verifyAccessToken(token, teamDomain, audience) {
  const parts = token.split('.');
  if (parts.length !== 3) throw new Error('Token inválido.');

  const header = decodeJson(parts[0]);
  const claims = decodeJson(parts[1]);
  if (header.alg !== 'RS256' || typeof header.kid !== 'string') throw new Error('Assinatura não suportada.');

  const key = await findSigningKey(teamDomain, header.kid);
  if (!key) throw new Error('Chave de assinatura desconhecida.');

  const cryptoKey = await crypto.subtle.importKey(
    'jwk',
    key,
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
    false,
    ['verify']
  );
  const signatureIsValid = await crypto.subtle.verify(
    'RSASSA-PKCS1-v1_5',
    cryptoKey,
    decodeBase64Url(parts[2]),
    new TextEncoder().encode(`${parts[0]}.${parts[1]}`)
  );
  if (!signatureIsValid) throw new Error('Assinatura inválida.');

  const expectedIssuer = new URL(teamDomain).origin;
  const tokenAudiences = Array.isArray(claims.aud) ? claims.aud : [claims.aud];
  const now = Math.floor(Date.now() / 1000);
  if (claims.iss !== expectedIssuer) throw new Error('Emissor inválido.');
  if (!tokenAudiences.includes(audience)) throw new Error('Audiência inválida.');
  if (typeof claims.exp !== 'number' || claims.exp <= now) throw new Error('Sessão expirada.');
  if (typeof claims.nbf === 'number' && claims.nbf > now) throw new Error('Sessão ainda não válida.');
  if (typeof claims.email !== 'string') throw new Error('Identidade sem email.');

  return claims;
}

async function findSigningKey(teamDomain, keyId) {
  let keys = await loadSigningKeys(teamDomain);
  let key = keys.find((candidate) => candidate.kid === keyId);
  if (key) return key;

  jwksCache.delete(teamDomain);
  keys = await loadSigningKeys(teamDomain);
  key = keys.find((candidate) => candidate.kid === keyId);
  return key || null;
}

async function loadSigningKeys(teamDomain) {
  const cached = jwksCache.get(teamDomain);
  if (cached && cached.expiresAt > Date.now()) return cached.keys;

  const response = await fetch(`${teamDomain}/cdn-cgi/access/certs`, { cache: 'no-store' });
  if (!response.ok) throw new Error(`O serviço de chaves respondeu ${response.status}.`);
  const jwks = await response.json();
  if (!Array.isArray(jwks.keys)) throw new Error('Resposta de chaves inválida.');

  jwksCache.set(teamDomain, { keys: jwks.keys, expiresAt: Date.now() + JWKS_CACHE_MS });
  return jwks.keys;
}

function decodeJson(segment) {
  return JSON.parse(new TextDecoder().decode(decodeBase64Url(segment)));
}

function decodeBase64Url(segment) {
  const base64 = segment.replace(/-/g, '+').replace(/_/g, '/');
  const padded = base64 + '='.repeat((4 - base64.length % 4) % 4);
  const binary = atob(padded);
  return Uint8Array.from(binary, (character) => character.charCodeAt(0));
}
