const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { execFileSync } = require("node:child_process");
const MEDIA = require("../media");

test("lists media but excludes thumbnails, metadata and partial files", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "zapt-media-test-"));
  for (const f of ["zapt_1.mp4", "zapt_1.jpg", "zapt_1_title.txt", "zapt_1.part", "zapt_1.m4a"]) fs.writeFileSync(path.join(dir, f), f);
  assert.deepEqual(MEDIA.listMedia(dir, "zapt_1").sort(), ["zapt_1.m4a", "zapt_1.mp4"]);
  fs.rmSync(dir, { recursive: true, force: true });
});

test("detects compatible and incompatible Telegram/WhatsApp video streams", () => {
  const compatible = { format_name: "mov,mp4,m4a,3gp,3g2,mj2", video: { codec_name: "h264", pix_fmt: "yuv420p", width: 640, height: 360 }, audio: { codec_name: "aac" } };
  assert.equal(MEDIA.needsNormalize(compatible), false);
  assert.equal(MEDIA.needsNormalize({ ...compatible, video: { ...compatible.video, codec_name: "vp9" } }), true);
  assert.equal(MEDIA.needsNormalize({ ...compatible, audio: { codec_name: "opus" } }), true);
  assert.equal(MEDIA.needsNormalize({ ...compatible, format_name: "webm" }), true);
});

test("creates a safe mp4 filename", () => {
  assert.equal(MEDIA.safeFilename("A:/ private? video"), "A private video.mp4");
  assert.equal(MEDIA.safeFilename(""), "zapt-download.mp4");
});

test("normalizes a sample video and creates a Telegram thumbnail", async () => {
  if (!(() => { try { execFileSync("ffmpeg", ["-version"], { stdio: "ignore" }); execFileSync("ffprobe", ["-version"], { stdio: "ignore" }); return true; } catch (e) { return false; } })()) return;
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "zapt-media-test-"));
  const input = path.join(dir, "input.webm");
  const output = path.join(dir, "output.mp4");
  const thumb = path.join(dir, "thumb.jpg");
  execFileSync("ffmpeg", ["-y", "-f", "lavfi", "-i", "testsrc=size=321x241:rate=10", "-f", "lavfi", "-i", "sine=frequency=1000", "-t", "1", "-c:v", "libvpx-vp9", "-c:a", "libopus", input], { stdio: "ignore" });
  await MEDIA.normalizeVideo(input, output, 60000);
  const probed = await MEDIA.probe(output, 30000);
  assert.equal(probed.video.codec_name, "h264");
  assert.equal(probed.video.pix_fmt, "yuv420p");
  assert.equal(probed.audio.codec_name, "aac");
  await MEDIA.makeThumbnail(output, thumb, 30000);
  assert.ok(fs.statSync(thumb).size > 0);
  fs.rmSync(dir, { recursive: true, force: true });
});
