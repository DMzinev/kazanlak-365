// Verifies a published GitHub release end-to-end:
//  - every file in SHA256SUMS.txt downloads and matches its checksum
//  - latest.json points at this release, and every updater signature verifies
//    against the public key compiled into the app (src-tauri/tauri.conf.json)
// Usage: node scripts/verify-release.mjs [tag] [--repo owner/name]
import crypto from "node:crypto";
import fs from "node:fs";

const args = process.argv.slice(2);
const repo = args.includes("--repo") ? args[args.indexOf("--repo") + 1] : "DMzinev/kazanlak-365";
let tag = args.find((a) => /^v\d/.test(a));
const conf = JSON.parse(fs.readFileSync(new URL("../src-tauri/tauri.conf.json", import.meta.url), "utf8"));

async function get(url) {
  const res = await fetch(url, { redirect: "follow", headers: { "User-Agent": "kazanlak-365-verify" } });
  if (!res.ok) throw new Error(`${res.status} ${url}`);
  return Buffer.from(await res.arrayBuffer());
}

if (!tag) {
  const feed = (await get(`https://github.com/${repo}/releases.atom`)).toString();
  tag = decodeURIComponent(feed.match(/\/releases\/tag\/([^"'<>\s]+)/)[1]);
}
const base = `https://github.com/${repo}/releases/download/${tag}`;
const failures = [];
const fail = (msg) => { failures.push(msg); console.log(`  FAIL ${msg}`); };

// minisign (as used by Tauri): base64(text) whose second line is base64(alg[2] keyId[8] key/sig)
const minisignLine = (b64, n) => Buffer.from(Buffer.from(b64, "base64").toString().split("\n")[n].trim(), "base64");
const pub = minisignLine(conf.plugins.updater.pubkey, 1);
const pubKey = crypto.createPublicKey({
  key: Buffer.concat([Buffer.from("302a300506032b6570032100", "hex"), pub.subarray(10)]),
  format: "der",
  type: "spki",
});
function verifySig(file, sigB64) {
  const text = Buffer.from(sigB64, "base64").toString().split("\n");
  const sig = Buffer.from(text[1].trim(), "base64");
  if (!sig.subarray(2, 10).equals(pub.subarray(2, 10))) return "key id mismatch";
  const alg = sig.subarray(0, 2).toString();
  const msg = alg === "ED" ? crypto.createHash("blake2b512").update(file).digest() : file;
  if (!crypto.verify(null, msg, pubKey, sig.subarray(10))) return "bad signature";
  const trusted = Buffer.from(text[2].replace(/^trusted comment: /, ""));
  const global = Buffer.from(text[3].trim(), "base64");
  if (!crypto.verify(null, Buffer.concat([sig.subarray(10), trusted]), pubKey, global)) return "bad trusted comment signature";
  return null;
}

console.log(`Verifying ${repo} ${tag}`);
const sums = new Map(
  (await get(`${base}/SHA256SUMS.txt`)).toString().split("\n").filter(Boolean)
    .map((l) => l.trim().split(/\s+\*?/)).map(([h, n]) => [n, h.toLowerCase()])
);
const files = new Map();
for (const [name, want] of sums) {
  const t0 = Date.now();
  const buf = await get(`${base}/${encodeURIComponent(name)}`);
  files.set(name, buf);
  const got = crypto.createHash("sha256").update(buf).digest("hex");
  const mbps = (buf.length / 1048576 / ((Date.now() - t0) / 1000)).toFixed(1);
  if (got !== want) fail(`${name}: sha256 ${got} != ${want}`);
  else console.log(`  ok   ${name} (${(buf.length / 1048576).toFixed(1)} MB, ${mbps} MB/s)`);
}
for (const kind of ["windows", "android", "macos", "linux"]) {
  const re = { windows: /setup\.exe$/, android: /\.apk$/, macos: /\.dmg$/, linux: /\.AppImage$/ }[kind];
  if (![...sums.keys()].some((n) => re.test(n))) fail(`no ${kind} installer in SHA256SUMS.txt`);
}

const latest = JSON.parse((await get(`${base}/latest.json`)).toString());
if (`v${latest.version}` !== tag) fail(`latest.json version ${latest.version} != ${tag}`);
for (const [platform, entry] of Object.entries(latest.platforms || {})) {
  if (!entry.url.startsWith(`${base}/`)) { fail(`${platform}: url outside release (${entry.url})`); continue; }
  const name = decodeURIComponent(entry.url.slice(base.length + 1));
  const buf = files.get(name) || (await get(entry.url));
  const err = verifySig(buf, entry.signature);
  if (err) fail(`${platform}: ${name} ${err}`);
  else console.log(`  ok   updater signature ${platform} -> ${name}`);
}
for (const p of ["windows-x86_64", "darwin-aarch64", "darwin-x86_64", "linux-x86_64"]) {
  if (!latest.platforms?.[p]) fail(`latest.json missing ${p}`);
}

console.log(failures.length ? `\n${failures.length} FAILURE(S)` : `\nRELEASE ${tag} VERIFIED`);
process.exit(failures.length ? 1 : 0);
