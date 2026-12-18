import { randomBytes, createHash } from 'node:crypto';
import { z } from 'zod';
import { verifyPassword, passwordHash } from '../database.js';
import { stringField } from '../validation.js';

const hash = (value) => createHash('sha256').update(value).digest('hex');

export function createAuthModule({ db, origin, secure, fail, json, parseBody }) {
  const makeCookie = (value, age) =>
    `krm-session=${value}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${age}${secure ? '; Secure' : ''}`;

  const getUser = async (req) => {
    const token = req.headers.get('cookie')?.match(/(?:^|;\s*)krm-session=([a-f0-9]{64})(?:;|$)/)?.[1];
    return token ? (await db.prepare('SELECT email FROM sessions WHERE token=? AND expires>?').get(hash(token), Date.now())) : null;
  };

  const requireAdmin = async (req) => {
    const account = await getUser(req);
    if (!account) fail(401, 'Please sign in again.');
    return account;
  };

  const rateLimit = async (key, max, windowMs) => db.transaction(async () => {
    const now = Date.now();
    (await db.prepare('DELETE FROM rate_limits WHERE expires<?').run(now));
    const row = (await db.prepare('SELECT * FROM rate_limits WHERE key=?').get(key));
    if (row?.count >= max) fail(429, 'Too many requests. Please try again later.');
    (await db.prepare('INSERT INTO rate_limits(key,count,expires) VALUES(?,1,?) ON CONFLICT(key) DO UPDATE SET count=count+1').run(key, now + windowMs));
  });

  async function login(req) {
    await rateLimit('login', 25, 15 * 60 * 1000);
    const input = z.object({ email: z.email().max(200), password: stringField({ min: 1, max: 256 }) }).parse(await parseBody(req));
    return db.transaction(async () => {
    const account = (await db.prepare('SELECT * FROM users WHERE email=?').get(input.email.toLowerCase()));
    if (!verifyPassword(input.password, account?.password || passwordHash('unused-dummy-password')) || !account) {
      fail(401, 'Email or password is incorrect.');
    }
    const token = randomBytes(32).toString('hex');
    (await db.prepare("DELETE FROM rate_limits WHERE key='login'").run());
    (await db.prepare('DELETE FROM sessions WHERE expires<?').run(Date.now()));
    (await db.prepare('INSERT INTO sessions VALUES(?,?,?)').run(hash(token), account.email, Date.now() + 8 * 3600000));
    return json({ ok: true }, 200, { 'Set-Cookie': makeCookie(token, 8 * 3600) });
    });
  }

  async function me(req) {
    return json(await requireAdmin(req));
  }

  async function logout(req) {
    const token = req.headers.get('cookie')?.match(/krm-session=([a-f0-9]{64})/)?.[1];
    if (token) (await db.prepare('DELETE FROM sessions WHERE token=?').run(hash(token)));
    return json({ ok: true }, 200, { 'Set-Cookie': makeCookie('', 0) });
  }

  return { getUser, requireAdmin, rateLimit, login, me, logout };
}
