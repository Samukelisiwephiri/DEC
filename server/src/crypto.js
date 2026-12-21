// Demonstration cryptography: Paillier supports additive homomorphic tallying.
// The Shamir module below shares a 256-bit AES wrapping key 3-of-5; this is key custody,
// not a distributed threshold-Paillier decryption protocol. See SECURITY.md.
import crypto from 'node:crypto';
import { generateRandomKeysSync } from 'paillier-bigint';
const parties = ['RED','BLUE','GOLD','GREEN'];
let publicKey, privateKey;
export async function initCrypto() {
  const keys = generateRandomKeysSync(256);
  publicKey=keys.publicKey; privateKey=keys.privateKey;
}
export function encryptChoice(code) {
  if(!publicKey || !parties.includes(code)) throw new Error('Cryptographic service unavailable or invalid party');
  const vector=parties.map(p=>p===code?1n:0n);
  return JSON.stringify(vector.map(n=>publicKey.encrypt(n).toString()));
}
export function decryptTally(ciphertexts) {
  if(!privateKey || !publicKey) throw new Error('Cryptographic service unavailable');
  // Paillier's additive homomorphism: multiply ciphertexts modulo n², then decrypt
  // only the four aggregate ciphertexts (one per party), not individual ballots.
  const modulus=publicKey.n*publicKey.n;
  const aggregate=[1n,1n,1n,1n];
  for(const encoded of ciphertexts) {
    const vector=JSON.parse(encoded);
    vector.forEach((c,i)=>{ aggregate[i]=(aggregate[i]*BigInt(c))%modulus; });
  }
  return Object.fromEntries(parties.map((p,i)=>[p,Number(privateKey.decrypt(aggregate[i]))]));
}
// Shamir Secret Sharing over a prime field. Used for the demo's key-custody exercise.
const P=(1n<<521n)-1n;
const mod=(x)=>((x%P)+P)%P;
const pow=(a,n)=>{let r=1n;while(n){if(n&1n)r=mod(r*a);a=mod(a*a);n>>=1n;}return r;};
const inv=a=>pow(a,P-2n);
export function splitSecret(secretHex, threshold=3, count=5) {
  const secret=BigInt(`0x${secretHex}`); const coeff=[secret,...Array.from({length:threshold-1},()=>BigInt('0x'+crypto.randomBytes(64).toString('hex'))%P)];
  return Array.from({length:count},(_,j)=>{const x=BigInt(j+1);let y=0n;coeff.forEach((a,i)=>y=mod(y+a*pow(x,BigInt(i))));return {x:Number(x),y:y.toString()};});
}
export function combineShares(shares) {
  if(shares.length<3) throw new Error('Three shares are required');
  let secret=0n;
  for(let i=0;i<3;i++){const xi=BigInt(shares[i].x), yi=BigInt(shares[i].y);let num=1n,den=1n;
    for(let j=0;j<3;j++)if(i!==j){const xj=BigInt(shares[j].x);num=mod(num*(-xj));den=mod(den*(xi-xj));}
    secret=mod(secret+yi*num*inv(den));
  }
  return secret.toString(16).padStart(64,'0');
}
