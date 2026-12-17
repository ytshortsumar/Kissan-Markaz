// ── 0. Load .env ────────────────────────────────────────────────
import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dir = dirname(fileURLToPath(import.meta.url));
try {
  // Simple .env parser (no extra dependency needed)
  const lines = readFileSync(resolve(__dir, '.env'), 'utf8').split('\n');
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    const val = trimmed.slice(eq + 1).trim().replace(/^["']|["']$/g, '');
    if (!process.env[key]) process.env[key] = val;
  }
} catch {
  // .env file optional if vars are set in the shell
}

// ── 1. Imports ───────────────────────────────────────────────────
import express from 'express';
import session from 'express-session';
import { randomBytes, createHash, timingSafeEqual } from 'node:crypto';
import { createRemoteJWKSet, jwtVerify } from 'jose';

// ── 2. Validate required environment variables ───────────────────
const env = process.env;
const REQUIRED = ['ISSUER', 'AUTH_URL', 'TOKEN_URL', 'JWKS_URL',
                  'CLIENT_ID', 'REDIRECT_URI', 'SESSION_SECRET'];

for (const k of REQUIRED) {
  if (!env[k]) throw new Error(`Missing environment variable: ${k}`);
}

// ── 3. App setup ─────────────────────────────────────────────────
const app = express();

// JWKS remote key set (cached automatically by jose)
const jwks = createRemoteJWKSet(new URL(env.JWKS_URL));

// Helper: cryptographically random base64url string
const random = () => randomBytes(32).toString('base64url');

// Session middleware
app.use(session({
  secret: env.SESSION_SECRET,
  resave: false,
  saveUninitialized: false,
  cookie: {
    httpOnly: true,          // JS cannot read the cookie
    sameSite: 'lax',         // CSRF protection
    secure: env.NODE_ENV === 'production',  // HTTPS only in prod
    maxAge: 600_000          // 10 minutes
  }
}));

// ── 4. Activity 1 – /login: build PKCE + state + nonce ──────────
app.get('/login', (req, res, next) => {
  // Generate random values for each login attempt
  const verifier = random();   // PKCE code verifier (stays on server)
  const state    = random();   // Correlates redirect response to this session
  const nonce    = random();   // Binds ID token to this exact login attempt

  // Persist flow data server-side (never expose verifier to browser)
  req.session.flow = { verifier, state, nonce, started: Date.now() };

  // SHA-256 challenge = Base64url(SHA256(verifier))
  const challenge = createHash('sha256').update(verifier).digest('base64url');

  // Build provider authorization URL
  const url = new URL(env.AUTH_URL);
  url.search = new URLSearchParams({
    client_id:             env.CLIENT_ID,
    redirect_uri:          env.REDIRECT_URI,
    response_type:         'code',
    scope:                 'openid profile email',
    state,
    nonce,
    code_challenge:        challenge,
    code_challenge_method: 'S256'
  });

  // Save session before redirect (guards against race conditions)
  req.session.save(err => err ? next(err) : res.redirect(url.href));
});

// ── 5. Activity 2 – /callback: exchange code, verify ID token ───
app.get('/callback', async (req, res, next) => {
  // Consume flow immediately – prevents replay
  const flow = req.session.flow;
  delete req.session.flow;

  const state = req.query.state;
  const code  = req.query.code;

  // Reject missing/expired flow or missing query params
  if (!flow ||
      typeof state !== 'string' ||
      typeof code  !== 'string' ||
      Date.now() - flow.started > 600_000) {
    return res.status(400).send('Invalid authorization response (missing or expired flow)');
  }

  // Timing-safe state comparison (prevents timing attacks)
  const a = Buffer.from(state);
  const b = Buffer.from(flow.state);
  if (a.length !== b.length || !timingSafeEqual(a, b)) {
    return res.status(400).send('Invalid authorization response (state mismatch)');
  }

  // Exchange authorization code for tokens
  let tokens;
  try {
    const response = await fetch(env.TOKEN_URL, {
      method:  'POST',
      signal:  AbortSignal.timeout(10_000),   // 10 s timeout
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body:    new URLSearchParams({
        grant_type:    'authorization_code',
        code,
        client_id:     env.CLIENT_ID,
        redirect_uri:  env.REDIRECT_URI,
        code_verifier: flow.verifier          // Proves we made the original request
      })
    });

    if (!response.ok) {
      // Log status only – never log tokens or secrets
      console.error('Token endpoint returned', response.status);
      return res.status(401).send('Login failed (token exchange)');
    }

    tokens = await response.json();
  } catch (err) {
    return next(err);
  }

  // Verify the ID token signature and standard claims
  let payload;
  try {
    ({ payload } = await jwtVerify(tokens.id_token, jwks, {
      issuer:         env.ISSUER,
      audience:       env.CLIENT_ID,
      algorithms:     ['RS256'],              // Match provider signing algorithm
      requiredClaims: ['exp', 'iat', 'sub', 'nonce']
    }));
  } catch (err) {
    console.error('ID token verification failed:', err.code);
    return res.status(401).send('Login failed (token verification)');
  }

  // Check nonce matches what we sent (replay prevention)
  if (payload.nonce !== flow.nonce) {
    return res.status(401).send('Login failed (nonce mismatch)');
  }

  // Multi-audience check: if aud is an array, azp must equal client_id
  if (Array.isArray(payload.aud) &&
      payload.aud.length > 1 &&
      payload.azp !== env.CLIENT_ID) {
    return res.status(401).send('Login failed (azp mismatch)');
  }

  // Regenerate session ID after successful auth (session fixation prevention)
  req.session.regenerate(err => {
    if (err) return next(err);

    // Store only opaque identifiers – never store raw tokens in session
    req.session.user = {
      sub:    payload.sub,         // Subject (unique user ID at this provider)
      issuer: payload.iss,         // Issuer (use sub+iss together to identify user)
      name:   payload.name  ?? null,
      email:  payload.email ?? null
    };

    req.session.save(err => err ? next(err) : res.redirect('/me'));
  });
});

// ── 6. Protected route – /me ─────────────────────────────────────
app.get('/me', (req, res) => {
  if (!req.session.user) return res.status(401).send('Login required – visit /login');
  res.json(req.session.user);
});

// ── 7. Logout ────────────────────────────────────────────────────
app.get('/logout', (req, res, next) => {
  req.session.destroy(err => {
    if (err) return next(err);
    res.send('Logged out. <a href="/login">Login again</a>');
  });
});

// ── 8. Activity 3 helper – /flow-info ────────────────────────────
// Shows what fields to record (no secrets exposed)
app.get('/flow-info', (req, res) => {
  res.json({
    activity3_checklist: {
      authorization_request:  ['scope', 'state_present', 'code_challenge_method=S256'],
      callback:               ['code_present', 'state_matches', 'no_access_token_in_url'],
      token_response_inspect: ['token_type', 'expires_in', 'id_token_present'],
      id_token_checks:        ['signature', 'issuer', 'audience', 'expiry', 'nonce'],
      local_session:          ['opaque_cookie', 'session_id_regenerated_after_login']
    },
    note: 'Never log code, verifier, access_token or id_token values.'
  });
});

// ── 9. Error handler ─────────────────────────────────────────────
app.use((err, req, res, _next) => {
  console.error('Unhandled error:', err.message);
  res.status(500).send('Internal error');
});

// ── 10. Start server ─────────────────────────────────────────────
app.listen(4005, () => {
  console.log('OAuth lab running → http://localhost:4005');
  console.log('  Login  : http://localhost:4005/login');
  console.log('  Profile: http://localhost:4005/me');
  console.log('  Logout : http://localhost:4005/logout');
});