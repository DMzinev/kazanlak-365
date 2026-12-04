import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync, spawnSync } from "node:child_process";

const ROOT = process.cwd();
const env = { ...process.env };
let cargoPrefix = [];

try {
  const toolchains = execFileSync("rustup", ["toolchain", "list"], { encoding: "utf8" });
  if (toolchains.includes("stable-x86_64-pc-windows-gnullvm")) {
    cargoPrefix = ["+stable-x86_64-pc-windows-gnullvm"];
    // Link libunwind statically; otherwise installed builds fail to start without libunwind.dll.
    const gnullvmFlags = env.CARGO_TARGET_X86_64_PC_WINDOWS_GNULLVM_RUSTFLAGS || "";
    if (!gnullvmFlags.includes("crt-static")) {
      env.CARGO_TARGET_X86_64_PC_WINDOWS_GNULLVM_RUSTFLAGS = `${gnullvmFlags} -C target-feature=+crt-static`.trim();
    }
    console.log("[tauri-build-win] Using installed toolchain: stable-x86_64-pc-windows-gnullvm");
  } else {
    const vv = execFileSync("rustc", ["-vV"], { encoding: "utf8" });
    const hostMatch = vv.match(/^host:\s*(.+)$/m);
    const host = hostMatch ? hostMatch[1].trim() : "";
    if (host === "x86_64-pc-windows-gnu") {
      const sysroot = execFileSync("rustc", ["--print", "sysroot"], { encoding: "utf8" }).trim();
      const scGcc = path.join(sysroot, "lib", "rustlib", host, "bin", "self-contained", "x86_64-w64-mingw32-gcc.exe");
      const gccLdDir = path.join(sysroot, "lib", "rustlib", host, "bin", "gcc-ld");
      const ldLld = path.join(gccLdDir, "ld.lld.exe");
      if (fs.existsSync(scGcc) && fs.existsSync(ldLld)) {
        env.CARGO_TARGET_X86_64_PC_WINDOWS_GNU_LINKER = scGcc;
        const baseFlags = env.CARGO_TARGET_X86_64_PC_WINDOWS_GNU_RUSTFLAGS || "";
        env.CARGO_TARGET_X86_64_PC_WINDOWS_GNU_RUSTFLAGS =
          `${baseFlags} -C link-self-contained=yes -C link-arg=-fuse-ld=lld -C link-arg=-B${gccLdDir}`.trim();
        console.log(`[tauri-build-win] Using bundled gcc + lld: ${ldLld}`);
      }
    }
  }
} catch (err) {
  console.warn("[tauri-build-win] Failed to inspect rustc host:", err?.message || err);
}

if (!env.TAURI_SIGNING_PRIVATE_KEY) {
  const defaultKey = path.join(os.homedir(), ".tauri", "kazanlak365.key");
  if (fs.existsSync(defaultKey)) {
    env.TAURI_SIGNING_PRIVATE_KEY = defaultKey;
    if (env.TAURI_SIGNING_PRIVATE_KEY_PASSWORD === undefined) {
      env.TAURI_SIGNING_PRIVATE_KEY_PASSWORD = "";
    }
    console.log(`[tauri-build-win] Using updater signing key: ${defaultKey}`);
  }
}

console.log("[tauri-build-win] Building web bundle (dist-app/)...");
const webRes = spawnSync(process.execPath, [path.join(ROOT, "scripts", "build-web-bundle.mjs")], {
  cwd: ROOT,
  env,
  stdio: "inherit",
});
if (webRes.status !== 0) process.exit(webRes.status || 1);

// GNU targets load WebView2Loader.dll dynamically (MSVC links it statically), so ship it next to the exe.
function findWebView2Loader() {
  const registrySrc = path.join(env.CARGO_HOME || path.join(os.homedir(), ".cargo"), "registry", "src");
  if (!fs.existsSync(registrySrc)) return null;
  const candidates = [];
  for (const index of fs.readdirSync(registrySrc)) {
    const indexDir = path.join(registrySrc, index);
    for (const crate of fs.readdirSync(indexDir)) {
      if (!crate.startsWith("webview2-com-sys-")) continue;
      const dll = path.join(indexDir, crate, "x64", "WebView2Loader.dll");
      if (fs.existsSync(dll)) candidates.push({ dll, mtime: fs.statSync(dll).mtimeMs });
    }
  }
  candidates.sort((a, b) => b.mtime - a.mtime);
  return candidates[0]?.dll || null;
}

const userArgs = process.argv.slice(2);
const tauriArgs = [...cargoPrefix, "tauri", "build"];
if (!userArgs.includes("--bundles") && !userArgs.includes("-b")) {
  tauriArgs.push("--bundles", "nsis,msi");
}
if (cargoPrefix.length || env.CARGO_TARGET_X86_64_PC_WINDOWS_GNU_LINKER) {
  const loader = findWebView2Loader();
  if (loader) {
    const stagedDir = path.join(ROOT, "src-tauri", "target", "k365-gnu");
    fs.mkdirSync(stagedDir, { recursive: true });
    fs.copyFileSync(loader, path.join(stagedDir, "WebView2Loader.dll"));
    tauriArgs.push("--config", JSON.stringify({
      bundle: { resources: { "target/k365-gnu/WebView2Loader.dll": "WebView2Loader.dll" } },
    }));
    console.log(`[tauri-build-win] Bundling WebView2Loader.dll from ${loader}`);
  } else {
    console.warn("[tauri-build-win] WebView2Loader.dll not found; installed GNU builds will not start.");
  }
}
tauriArgs.push(...userArgs);

console.log(`[tauri-build-win] Running: cargo ${tauriArgs.join(" ")}`);
const buildRes = spawnSync("cargo", tauriArgs, {
  cwd: ROOT,
  env,
  stdio: "inherit",
});
process.exit(buildRes.status ?? 1);
