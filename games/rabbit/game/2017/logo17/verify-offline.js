"use strict";

const fs = require("fs");
const path = require("path");
const vm = require("vm");
const directory = __dirname;
const sandbox = { window: {} };

vm.runInNewContext(fs.readFileSync(path.join(directory, "offline-assets.js"), "utf8"), sandbox);
const assets = sandbox.window.RABBIT_OFFLINE_ASSETS;
const textFiles = [
  "L1.json", "L2.json", "L3.json", "L4.json", "L5.json", "L6.json",
  "T1.json", "T2.json", "T3.json", "icon_sprite.svg"
];

for (const name of textFiles) {
  const original = fs.readFileSync(path.join(directory, name), "utf8");
  if (!assets[name] || assets[name].data !== original) throw new Error("Embedded asset mismatch: " + name);
  if (name.endsWith(".json")) JSON.parse(assets[name].data);
}

const originalSound = fs.readFileSync(path.join(directory, "sounds.ogg"));
const embeddedSound = Buffer.from(assets["sounds.ogg"].data, "base64");
if (!embeddedSound.equals(originalSound)) throw new Error("Embedded sound mismatch");

const html = fs.readFileSync(path.join(directory, "logo17.html"), "utf8");
const loaderOrder = [
  html.indexOf("offline-assets.js"),
  html.indexOf("offline-file-xhr.js"),
  html.lastIndexOf("logo17.2.js")
];
if (!(loaderOrder[0] >= 0 && loaderOrder[0] < loaderOrder[1] && loaderOrder[1] < loaderOrder[2])) {
  throw new Error("Offline loader order is wrong");
}
const hebrewStart = html.indexOf("\"iw\":{\"ALL\"");
const hebrewEnd = html.indexOf("}},\"ja\":", hebrewStart);
if (hebrewStart < 0 || hebrewEnd < 0) throw new Error("Hebrew localization missing");
if (!html.substring(hebrewStart, hebrewEnd).includes("\"{{LANGUAGE_DIRECTION}}\":\"rtl\"")) {
  throw new Error("Hebrew right-to-left localization is missing");
}

const runHtml = fs.readFileSync(path.join(directory, "..", "..", "run.html"), "utf8");
if (!runHtml.includes("logo17.html?hl=iw") || runHtml.includes("config.html")) {
  throw new Error("run.html does not bypass language selection in Hebrew");
}

if (!html.includes("offline-viewport-fit") || !html.includes("177.777778vh") || !html.includes("56.25vw")) {
  throw new Error("The viewport-fit fix is missing");
}

console.log("PASS: serverless Hebrew RTL startup, viewport fit, 6 levels, 3 tutorials, icon SVG, sound, and loader order verified.");
