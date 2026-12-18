// Copies the web app (../) into www/ for Capacitor. Same code as the web version.
import fs from "node:fs";
fs.rmSync("www", { recursive: true, force: true });
fs.mkdirSync("www");
for (const f of ["index.html", "app.js", "config.js", "calories.js", "icon.svg", "manifest.webmanifest"])
  fs.copyFileSync(`../${f}`, `www/${f}`);
fs.copyFileSync("node_modules/@capacitor/core/dist/capacitor.js", "www/capacitor.js"); // provides Capacitor.registerPlugin
fs.writeFileSync("www/build.js", `window.RUNNER_BUILD = ${+process.env.RUNNER_BUILD || 0};\n`);
console.log("www ready");
