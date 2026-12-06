#!/usr/bin/env node
/**
 * Admin helper.
 *   npm run admin:hash            -> asks for a password (hidden) and prints ADMIN_PASSWORD_HASH
 *   npm run admin:hash -- --secret -> prints a random value for APP_SECRET / CRON_SECRET / WHATSAPP_WEBHOOK_VERIFY_TOKEN
 * Nothing is written to disk; copy the printed line into your hosting dashboard (or .env.local).
 */
import crypto from "node:crypto";

const b64url = (b) => Buffer.from(b).toString("base64url");

if (process.argv.includes("--secret")) {
  console.log(crypto.randomBytes(36).toString("base64url"));
  process.exit(0);
}

function askHidden(question) {
  return new Promise((resolve) => {
    process.stdout.write(question);
    const stdin = process.stdin;
    if (!stdin.isTTY) {
      // piped input (CI): read one line
      let data = "";
      stdin.setEncoding("utf8");
      stdin.on("data", (c) => (data += c));
      stdin.on("end", () => resolve(data.split(/\r?\n/)[0]));
      return;
    }
    stdin.setRawMode(true);
    stdin.resume();
    stdin.setEncoding("utf8");
    let value = "";
    const onData = (ch) => {
      for (const c of ch) {
        if (c === "\u0003") process.exit(130); // ctrl-c
        if (c === "\r" || c === "\n") {
          stdin.setRawMode(false);
          stdin.pause();
          stdin.removeListener("data", onData);
          process.stdout.write("\n");
          return resolve(value);
        }
        if (c === "\u007f" || c === "\b") value = value.slice(0, -1);
        else value += c;
      }
    };
    stdin.on("data", onData);
  });
}

const password = await askHidden("New admin password (min 10 characters): ");
if (password.length < 10) {
  console.error("Password is too short - use at least 10 characters.");
  process.exit(1);
}
const confirm = process.stdin.isTTY ? await askHidden("Repeat password: ") : password;
if (confirm !== password) {
  console.error("Passwords do not match.");
  process.exit(1);
}

const salt = crypto.randomBytes(16);
const hash = crypto.scryptSync(password, salt, 32, { N: 16384, r: 8, p: 1 });
console.log("\nAdd this to your environment variables:\n");
console.log(`ADMIN_PASSWORD_HASH=scrypt.${b64url(salt)}.${b64url(hash)}`);
console.log("\n(and ADMIN_USERNAME=<the username you want>)");
