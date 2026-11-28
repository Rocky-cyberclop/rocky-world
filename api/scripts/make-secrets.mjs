// Makes the two secret lines for .env (and for Render's Environment settings):
//   ADMIN_PASSWORD_HASH_B64  = argon2 hash of your admin password (base64, so no "$" quoting problems)
//   JWT_SECRET               = random key that signs the login cookie
// Run: docker compose run --rm dev npm run secrets
import argon2 from 'argon2';
import { randomBytes } from 'node:crypto';
import readline from 'node:readline';

function askHidden(question) {
  return new Promise((resolve) => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    let muted = false;
    rl._writeToOutput = (text) => {
      if (!muted) rl.output.write(text);
      else if (text.includes('\n') || text.includes('\r')) rl.output.write('\n');
      else rl.output.write('*');
    };
    rl.question(question, (answer) => {
      rl.close();
      resolve(answer);
    });
    muted = true;
  });
}

const password = await askHidden('New admin password (min 12 characters): ');
if (password.length < 12) {
  console.error('\nToo short. Use at least 12 characters.');
  process.exit(1);
}
const again = await askHidden('Type it again: ');
if (password !== again) {
  console.error('\nThe two passwords are different. Try again.');
  process.exit(1);
}

const hash = await argon2.hash(password, { type: argon2.argon2id });
const hashB64 = Buffer.from(hash, 'utf8').toString('base64');
const jwtSecret = randomBytes(48).toString('base64url');

console.log('\nPut these two lines in .env (replace the empty ones). Keep them secret:\n');
console.log(`ADMIN_PASSWORD_HASH_B64=${hashB64}`);
console.log(`JWT_SECRET=${jwtSecret}`);
