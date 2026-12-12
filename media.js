const fs = require("fs");
const path = require("path");
const { spawn } = require("child_process");

const MEDIA_EXT = /\.(mp4|m4v|mov|mkv|webm|avi|flv|mp3|m4a|aac|opus|wav|ogg)$/i;
const VIDEO_EXT = /\.(mp4|m4v|mov|mkv|webm|avi|flv)$/i;

function listMedia(tmp, prefix) {
  return fs.readdirSync(tmp)
    .filter((name) => name.startsWith(prefix + ".") && MEDIA_EXT.test(name) && !/\.(part|ytdl)$/i.test(name))
    .sort((a, b) => fs.statSync(path.join(tmp, b)).size - fs.statSync(path.join(tmp, a)).size);
}

function safeFilename(title, fallback = "zapt-download") {
  const clean = String(title || fallback)
    .replace(/[\\/:*?"<>|\x00-\x1f]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 100);
  return (clean || fallback) + ".mp4";
}

function needsNormalize(probe) {
  if (!probe || !probe.video) return true;
  const format = String(probe.format_name || "").split(",");
  const video = probe.video;
  const audio = probe.audio;
  return !format.includes("mp4") || video.codec_name !== "h264" || video.pix_fmt !== "yuv420p" ||
    (audio && audio.codec_name !== "aac") || !Number.isFinite(Number(video.width)) || !Number.isFinite(Number(video.height));
}

function run(bin, args, timeoutMs, onProcess) {
  return new Promise((resolve, reject) => {
    let stderr = "";
    let settled = false;
    const child = spawn(bin, args, { stdio: ["ignore", "pipe", "pipe"] });
    if (onProcess) onProcess(child);
    const timer = setTimeout(() => {
      try { child.kill("SIGKILL"); } catch (e) {}
      finish(new Error(bin + " timed out"));
    }, timeoutMs || 30 * 60 * 1000);
    const finish = (err, value) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (err) reject(Object.assign(err, { stderr })); else resolve(value);
    };
    child.stdout.on("data", () => {});
    child.stderr.on("data", (data) => { stderr = (stderr + data.toString()).slice(-4000); });
    child.on("error", finish);
    child.on("close", (code) => code === 0 ? finish(null, { stderr }) : finish(new Error(bin + " exited " + code + (stderr ? ": " + stderr.trim().split("\n").slice(-1)[0] : ""))));
  });
}

async function probe(file, timeoutMs, onProcess) {
  let output = "";
  await new Promise((resolve, reject) => {
    let settled = false;
    const child = spawn("ffprobe", ["-v", "error", "-show_entries", "format=format_name,duration:stream=index,codec_type,codec_name,width,height,pix_fmt", "-of", "json", file]);
    if (onProcess) onProcess(child);
    const timer = setTimeout(() => { try { child.kill("SIGKILL"); } catch (e) {} finish(new Error("ffprobe timed out")); }, timeoutMs || 30000);
    const finish = (err) => { if (settled) return; settled = true; clearTimeout(timer); err ? reject(err) : resolve(); };
    child.stdout.on("data", (d) => { output += d.toString(); });
    child.stderr.on("data", () => {});
    child.on("error", finish);
    child.on("close", (code) => code === 0 ? finish() : finish(new Error("ffprobe exited " + code)));
  });
  const data = JSON.parse(output);
  const streams = data.streams || [];
  return {
    format_name: data.format && data.format.format_name || "",
    duration: Number(data.format && data.format.duration) || 0,
    video: streams.find((s) => s.codec_type === "video") || null,
    audio: streams.find((s) => s.codec_type === "audio") || null,
  };
}

async function normalizeVideo(input, output, timeoutMs, onProcess) {
  await run("ffmpeg", ["-y", "-hide_banner", "-loglevel", "error", "-i", input,
    "-map", "0:v:0", "-map", "0:a:0?", "-c:v", "libx264", "-preset", "veryfast", "-crf", "23",
    "-profile:v", "main", "-pix_fmt", "yuv420p", "-vf", "scale=trunc(iw/2)*2:trunc(ih/2)*2",
    "-c:a", "aac", "-b:a", "128k", "-ar", "48000", "-movflags", "+faststart", "-map_metadata", "0", output], timeoutMs, onProcess);
  return output;
}

async function faststartRemux(input, output, timeoutMs, onProcess) {
  await run("ffmpeg", ["-y", "-hide_banner", "-loglevel", "error", "-i", input, "-map", "0", "-c", "copy", "-movflags", "+faststart", output], timeoutMs, onProcess);
  return output;
}

async function makeThumbnail(input, output, timeoutMs, onProcess) {
  await run("ffmpeg", ["-y", "-hide_banner", "-loglevel", "error", "-ss", "0.1", "-i", input, "-frames:v", "1", "-vf", "scale=640:640:force_original_aspect_ratio=decrease", "-q:v", "3", output], timeoutMs, onProcess);
  return output;
}

module.exports = { listMedia, safeFilename, needsNormalize, probe, normalizeVideo, faststartRemux, makeThumbnail, VIDEO_EXT };
