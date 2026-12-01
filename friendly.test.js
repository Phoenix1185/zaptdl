const {friendlyError:f}=require("./friendly");const a=require("assert");
const raw="ERROR: [TikTok] 1: This post may not be comfortable for some audiences. Log in for access. Use --cookies-from-browser or --cookies for the authentication. See https://github.com/yt-dlp/yt-dlp/wiki/FAQ";
a(/needs a login/.test(f(raw)));a(!/cookies|yt-dlp/.test(f(raw)));
a(/couldn't read/.test(f("ERROR: Unable to extract x; please report this issue on https://github.com/yt-dlp/yt-dlp/issues?q= , filling out the appropriate issue template. Confirm you are on the latest version using yt-dlp -U")));
a(/isn't one/.test(f("ERROR: Unsupported URL: x")));a(/removed/.test(f("Video unavailable")));
a(!/yt-dlp/.test(f("zzz weird")));
// YouTube bot check must read as an IP/bot block, not private or age-restricted content
const yt="ERROR: [youtube] aqz-KE-bpKQ: Sign in to confirm you're not a bot. Use --cookies-from-browser or --cookies for the authentication. See  https://github.com/yt-dlp/yt-dlp/wiki/FAQ#how-do-i-pass-cookies-to-yt-dlp";
a(/bot check/.test(f(yt)));a(!/needs a login/.test(f(yt)));a(!/yt-dlp/.test(f(yt)));
// Vimeo / Reddit login walls still read as login required
const vm="ERROR: [vimeo] 76979871: The web client only works when logged-in. Use --cookies, --cookies-from-browser, --username and --password, --netrc-cmd, or --netrc (vimeo) to provide account credentials.";
a(/needs a login/.test(f(vm)));a(!/bot check/.test(f(vm)));
const rd="ERROR: [Reddit] 1g7g5jq: Account authentication is required. Use --cookies-from-browser or --cookies for the authentication.";
a(/needs a login/.test(f(rd)));
// IP block is platform-neutral now, never claims TikTok for someone else's block
const ipb="ERROR: [generic] Unable to download webpage: HTTP Error 403: Forbidden (IP address is blocked)";
a(/blocking my server IP/.test(f(ipb)));a(!/TikTok/.test(f(ipb)));
console.log("ok");
