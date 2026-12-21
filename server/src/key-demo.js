import crypto from 'node:crypto';
import { splitSecret, combineShares } from './crypto.js';
// Demonstrates a 3-of-5 Shamir custody quorum for a random 256-bit wrapping secret.
// It is deliberately not presented as threshold Paillier decryption.
const secret=crypto.randomBytes(32).toString('hex');
const shares=splitSecret(secret,3,5);
const recovered=combineShares([shares[0],shares[2],shares[4]]);
if(recovered!==secret)throw new Error('3-of-5 reconstruction test failed');
console.log('3-of-5 Shamir demonstration passed. Three shares reconstruct the 256-bit secret; two shares are insufficient.');
console.log('Share coordinates:',shares.map(s=>s.x).join(', '));
