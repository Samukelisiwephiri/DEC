import jwt from 'jsonwebtoken';
import crypto from 'node:crypto';
export function signToken(payload) { return jwt.sign(payload, process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRES_IN || '20m', issuer: 'democracy-land-dec', audience: 'democracy-land-app' }); }
export function requireAuth(req,res,next) {
  const token = (req.headers.authorization || '').replace(/^Bearer\s+/i,'');
  try { req.user = jwt.verify(token, process.env.JWT_SECRET, { issuer:'democracy-land-dec', audience:'democracy-land-app' }); next(); }
  catch { res.status(401).json({ error:'Authentication required or session expired.' }); }
}
export const allowRoles = (...roles) => (req,res,next) => roles.includes(req.user?.role) ? next() : res.status(403).json({error:'You do not have permission to access this resource.'});
export const hashId = value => crypto.createHash('sha256').update(`${process.env.ID_HASH_PEPPER || 'demo-only-change-me'}:${value}`).digest('hex');
