import { env } from '../config/env.js';
import {
  registerUser,
  loginUser,
  rotateRefreshToken,
  revokeRefreshFamily,
  verifyEmailByToken,
  getRefreshCookieOptions,
  getClearRefreshCookieOptions,
} from '../services/authService.js';
import { serializeUser } from '../utils/serializers.js';

export async function register(req, res) {
  const { name, email, password } = req.body;
  const result = await registerUser({ name, email, password });

  res.cookie(env.COOKIE_NAME, result.refreshToken, getRefreshCookieOptions());
  res.status(201).json({
    accessToken: result.accessToken,
    user: serializeUser(result.user),
  });
}

export async function login(req, res) {
  const { email, password } = req.body;
  const result = await loginUser({ email, password });

  res.cookie(env.COOKIE_NAME, result.refreshToken, getRefreshCookieOptions());
  res.status(200).json({
    accessToken: result.accessToken,
    user: serializeUser(result.user),
  });
}

export async function refresh(req, res) {
  const rawToken = req.cookies?.[env.COOKIE_NAME];
  try {
    const result = await rotateRefreshToken(rawToken);
    res.cookie(env.COOKIE_NAME, result.refreshToken, getRefreshCookieOptions());
    res.status(200).json({
      accessToken: result.accessToken,
      user: serializeUser(result.user),
    });
  } catch (err) {
    res.clearCookie(env.COOKIE_NAME, getClearRefreshCookieOptions());
    throw err;
  }
}

export async function logout(req, res) {
  const rawToken = req.cookies?.[env.COOKIE_NAME];
  await revokeRefreshFamily(rawToken);
  res.clearCookie(env.COOKIE_NAME, getClearRefreshCookieOptions());
  res.status(200).json({ ok: true });
}

export async function me(req, res) {
  res.status(200).json({
    user: req.user ? serializeUser(req.user) : null,
  });
}

export async function verifyEmail(req, res) {
  const token = typeof req.query.token === 'string' ? req.query.token : '';
  const result = await verifyEmailByToken(token);
  const redirectUrl = new URL('/login', env.FRONTEND_URL);
  redirectUrl.searchParams.set('verified', result.verified ? 'true' : 'false');
  res.redirect(302, redirectUrl.toString());
}
