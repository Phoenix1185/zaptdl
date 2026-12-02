const assert = require("assert");
const fs = require("fs");
const path = require("path");

const source = fs.readFileSync(path.join(__dirname, "bot.js"), "utf8");
assert(source.includes(String.raw`const isYt = /youtube\.com|youtu\.be/.test(job.url);`));
assert(source.includes('const ytdlpBin = isYt ? "yt-dlp-remote" : "yt-dlp";'));
assert.strictEqual((source.match(/spawn\(ytdlpBin, args\)/g) || []).length, 2, "video and audio paths both use the selected runner");
assert.doesNotMatch(source, /tryLocalFallback|youtube remote failed, trying local/);
console.log("youtube routing tests: ok");
