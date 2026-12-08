const axios = require("axios");
const yts = require("yt-search");
const fs = require("fs-extra");
const path = require("path");
const { createCanvas, loadImage } = require("canvas");

// Config for 1000x2000 layout
const W = 1000;
const HEADER_H = 160;
const ROW_H = 190;
const PADDING = 30;
const THUMB_W = 260;
const THUMB_H = 146;
const FOOT_H = 90;

// -------------------- WORKING API (Arafat) --------------------
const API_JSON_URL = "https://raw.githubusercontent.com/Arafat-Core/cmds/refs/heads/main/api.json";
const SEARCH_API = "https://yt-search-ochre.vercel.app/api/search";

let DOWNLOAD_BASE = null;
let BASE_LAST_FETCH = 0;
const BASE_TTL = 5 * 60 * 1000; // 5 min

async function getDownloadBase() {
  if (DOWNLOAD_BASE && Date.now() - BASE_LAST_FETCH < BASE_TTL) return DOWNLOAD_BASE;
  const { data } = await axios.get(API_JSON_URL, { timeout: 10000 });
  if (!data || !data.download) throw new Error("Download API base not found");
  DOWNLOAD_BASE = String(data.download).replace(/\/+$/, "");
  BASE_LAST_FETCH = Date.now();
  return DOWNLOAD_BASE;
}

// Search: Arafat search API first, yt-search fallback
async function searchVideos(query, limit = 6) {
  try {
    const { data } = await axios.get(
      `${SEARCH_API}?q=${encodeURIComponent(query)}&limit=${limit}`,
      { timeout: 15000 }
    );
    if (data && data.success && data.results && data.results.length) {
      return data.results.slice(0, limit).map(v => ({
        videoId: v.videoId,
        title: v.title,
        url: v.url,
        timestamp: v.duration || "N/A",
        author: { name: v.author || "N/A" },
        thumbnail: v.thumbnail,
        views: v.views || 0
      }));
    }
  } catch (e) {
    console.log("⚠️ Search API failed, using yt-search:", e.message);
  }
  const res = await yts(query);
  return res.videos.slice(0, limit);
}

// -------------------- TEXT HELPERS --------------------

function cleanText(text) {
  if (!text) return "";
  const boldMap = {
    '𝗮': 'a', '𝗯': 'b', '𝗰': 'c', '𝗱': 'd', '𝗲': 'e', '𝗳': 'f', '𝗴': 'g', '𝗵': 'h', '𝗶': 'i', '𝗷': 'j', '𝗸': 'k', '𝗹': 'l', '𝗺': 'm',
    '𝗻': 'n', '𝗼': 'o', '𝗽': 'p', '𝗾': 'q', '𝗿': 'r', '𝘀': 's', '𝘁': 't', '𝘂': 'u', '𝘃': 'v', '𝘄': 'w', '𝘅': 'x', '𝘆': 'y', '𝘇': 'z',
    '𝗔': 'A', '𝗕': 'B', '𝗖': 'C', '𝗗': 'D', '𝗘': 'E', '𝗙': 'F', '𝗚': 'G', '𝗛': 'H', '𝗜': 'I', '𝗝': 'J', '𝗞': 'K', '𝗟': 'L', '𝗠': 'M',
    '𝗡': 'N', '𝗢': 'O', '𝗣': 'P', '𝗤': 'Q', '𝗥': 'R', '𝗦': 'S', '𝗧': 'T', '𝗨': 'U', '𝗩': 'V', '𝗪': 'W', '𝗫': 'X', '𝗬': 'Y', '𝗭': 'Z',
    '𝐚': 'a', '𝐛': 'b', '𝐜': 'c', '𝐝': 'd', '𝐞': 'e', '𝐟': 'f', '𝐠': 'g', '𝐡': 'h', '𝐢': 'i', '𝐣': 'j', '𝐤': 'k', '𝐥': 'l', '𝐦': 'm',
    '𝐧': 'n', '𝐨': 'o', '𝐩': 'p', '𝐪': 'q', '𝐫': 'r', '𝐬': 's', '𝐭': 't', '𝐮': 'u', '𝐯': 'v', '𝐰': 'w', '𝐱': 'x', '𝐲': 'y', '𝐳': 'z',
    '𝐀': 'A', '𝐁': 'B', '𝐂': 'C', '𝐃': 'D', '𝐄': 'E', '𝐅': 'F', '𝐆': 'G', '𝐇': 'H', '𝐈': 'I', '𝐉': 'J', '𝐊': 'K', '𝐋': 'L', '𝐌': 'M',
    '𝐍': 'N', '𝐎': 'O', '𝐏': 'P', '𝐐': 'Q', '𝐑': 'R', '𝐒': 'S', '𝐓': 'T', '𝐔': 'U', '𝐕': 'V', '𝐖': 'W', '𝐗': 'X', '𝐘': 'Y', '𝐙': 'Z',
    '𝟬': '0', '𝟭': '1', '𝟮': '2', '𝟯': '3', '𝟰': '4', '𝟱': '5', '𝟲': '6', '𝟳': '7', '𝟴': '8', '𝟵': '9'
  };
  let result = "";
  for (let i = 0; i < text.length; i++) {
    result += boldMap[text[i]] || text[i];
  }
  return result;
}

function formatViews(n) {
  if (!n || n === 0) return "0";
  if (typeof n === 'string') {
    if (n.includes('M')) return n;
    if (n.includes('K')) return n;
    if (n.includes('B')) return n;
    return n;
  }
  if (n >= 1e9) return (n / 1e9).toFixed(1) + "B";
  if (n >= 1e6) return (n / 1e6).toFixed(1) + "M";
  if (n >= 1e3) return (n / 1e3).toFixed(1) + "K";
  return n.toString();
}

function truncate(text, maxLen) {
  if (!text) return "";
  return text.length > maxLen ? text.slice(0, maxLen - 2) + ".." : text;
}

function wrapText(ctx, text, maxWidth) {
  const words = text.split('');
  const lines = [];
  let currentLine = '';

  for (let i = 0; i < words.length; i++) {
    const testLine = currentLine + words[i];
    const metrics = ctx.measureText(testLine);
    const testWidth = metrics.width;

    if (testWidth > maxWidth && currentLine.length > 0) {
      lines.push(currentLine);
      currentLine = words[i];
    } else {
      currentLine = testLine;
    }
  }
  lines.push(currentLine);
  return lines;
}

// -------------------- STYLE HELPERS --------------------

const FONT = "'Trebuchet MS', 'Segoe UI', 'DejaVu Sans', Arial, sans-serif";

// Rounded rectangle path
function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// Fancy bold unicode font for chat captions (A-Z a-z 0-9 only)
function fancy(text) {
  let out = "";
  for (const ch of String(text)) {
    const c = ch.codePointAt(0);
    if (c >= 65 && c <= 90) out += String.fromCodePoint(0x1D5D4 + (c - 65));
    else if (c >= 97 && c <= 122) out += String.fromCodePoint(0x1D5EE + (c - 97));
    else if (c >= 48 && c <= 57) out += String.fromCodePoint(0x1D7EC + (c - 48));
    else out += ch;
  }
  return out;
}

// -------------------- IMAGE GENERATOR (NEON GLASS STYLE) --------------------

async function generateSearchImage(videos, query, type, quality) {
  const resultsCount = Math.min(videos.length, 6);
  const totalH = HEADER_H + (resultsCount * ROW_H) + FOOT_H;
  const canvas = createCanvas(W, totalH);
  const ctx = canvas.getContext("2d");
  ctx.textAlign = "left";

  // Background
  const bg = ctx.createLinearGradient(0, 0, W, totalH);
  bg.addColorStop(0, "#0f0c29");
  bg.addColorStop(0.5, "#302b63");
  bg.addColorStop(1, "#1a1a2e");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, totalH);

  const glow = (cx, cy, rad, color) => {
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, rad);
    g.addColorStop(0, color);
    g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g;
    ctx.fillRect(cx - rad, cy - rad, rad * 2, rad * 2);
  };
  glow(0, 0, 520, "rgba(255,0,128,0.28)");
  glow(W, totalH * 0.5, 520, "rgba(0,229,255,0.18)");
  glow(0, totalH, 460, "rgba(124,77,255,0.28)");

  // Header: play logo
  const logoG = ctx.createLinearGradient(PADDING, 0, PADDING + 64, 0);
  logoG.addColorStop(0, "#ff0844");
  logoG.addColorStop(1, "#ff5f6d");
  rr(ctx, PADDING, 36, 66, 46, 14);
  ctx.fillStyle = logoG;
  ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.moveTo(PADDING + 26, 47);
  ctx.lineTo(PADDING + 26, 71);
  ctx.lineTo(PADDING + 46, 59);
  ctx.closePath();
  ctx.fill();

  // Header: gradient title
  const tg = ctx.createLinearGradient(PADDING + 85, 0, PADDING + 640, 0);
  tg.addColorStop(0, "#ff4ecd");
  tg.addColorStop(1, "#4ee1ff");
  ctx.fillStyle = tg;
  ctx.font = `bold 50px ${FONT}`;
  ctx.fillText("YOUTUBE DOWNLOADER", PADDING + 85, 76);

  // Header: type pill + query + quality pill
  const pillG = ctx.createLinearGradient(0, 0, 200, 0);
  pillG.addColorStop(0, "#7c4dff");
  pillG.addColorStop(1, "#ff4ecd");
  const label = type === "audio" ? "AUDIO" : "VIDEO";
  ctx.font = `bold 20px ${FONT}`;
  const lw = ctx.measureText(label).width + 36;
  rr(ctx, PADDING, 100, lw, 38, 19);
  ctx.fillStyle = pillG;
  ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.fillText(label, PADDING + 18, 126);

  ctx.font = `22px ${FONT}`;
  ctx.fillStyle = "#d6d0ff";
  ctx.fillText(`"${truncate(query, 36)}"`, PADDING + lw + 16, 127);

  if (type === "video") {
    ctx.font = `bold 20px ${FONT}`;
    const qLabel = `HD ${quality}p`;
    const qw = ctx.measureText(qLabel).width + 36;
    rr(ctx, W - PADDING - qw, 100, qw, 38, 19);
    ctx.strokeStyle = "#4ee1ff";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = "#4ee1ff";
    ctx.fillText(qLabel, W - PADDING - qw + 18, 126);
  }

  const lineG = ctx.createLinearGradient(PADDING, 0, W - PADDING, 0);
  lineG.addColorStop(0, "rgba(255,78,205,0.9)");
  lineG.addColorStop(1, "rgba(78,225,255,0.9)");
  ctx.fillStyle = lineG;
  ctx.fillRect(PADDING, HEADER_H - 12, W - PADDING * 2, 3);

  // Result cards
  for (let i = 0; i < resultsCount; i++) {
    const r = videos[i];
    const y = HEADER_H + (i * ROW_H);
    const cx = 20, cw = W - 40, cy = y + 8, ch = ROW_H - 16;

    // Glass card
    rr(ctx, cx, cy, cw, ch, 22);
    ctx.fillStyle = "rgba(255,255,255,0.07)";
    ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.15)";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Accent bar
    const barG = ctx.createLinearGradient(0, cy, 0, cy + ch);
    barG.addColorStop(0, "#ff4ecd");
    barG.addColorStop(1, "#4ee1ff");
    rr(ctx, cx, cy + 24, 6, ch - 48, 3);
    ctx.fillStyle = barG;
    ctx.fill();

    // Number badge
    const bx = cx + 48, by = y + ROW_H / 2;
    const badgeG = ctx.createLinearGradient(bx - 26, by - 26, bx + 26, by + 26);
    badgeG.addColorStop(0, "#7c4dff");
    badgeG.addColorStop(1, "#ff4ecd");
    ctx.beginPath();
    ctx.arc(bx, by, 27, 0, Math.PI * 2);
    ctx.fillStyle = badgeG;
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.font = `bold 30px ${FONT}`;
    ctx.textAlign = "center";
    ctx.fillText(`${i + 1}`, bx, by + 11);
    ctx.textAlign = "left";

    // Thumbnail (rounded)
    const thumbX = cx + 92;
    const thumbY = y + (ROW_H - THUMB_H) / 2;

    ctx.save();
    rr(ctx, thumbX, thumbY, THUMB_W, THUMB_H, 14);
    ctx.clip();
    try {
      const img = await loadImage(r.thumbnail);
      ctx.drawImage(img, thumbX, thumbY, THUMB_W, THUMB_H);
    } catch (e) {
      ctx.fillStyle = "#2b2b52";
      ctx.fillRect(thumbX, thumbY, THUMB_W, THUMB_H);
      ctx.fillStyle = "#9d8cff";
      ctx.font = `18px ${FONT}`;
      ctx.textAlign = "center";
      ctx.fillText("NO IMAGE", thumbX + THUMB_W / 2, thumbY + THUMB_H / 2);
      ctx.textAlign = "left";
    }
    ctx.restore();

    rr(ctx, thumbX, thumbY, THUMB_W, THUMB_H, 14);
    ctx.strokeStyle = "rgba(255,255,255,0.4)";
    ctx.lineWidth = 2;
    ctx.stroke();

    // Duration chip on thumbnail
    const dur = String(r.timestamp || "");
    if (dur) {
      ctx.font = `bold 16px ${FONT}`;
      const dw = ctx.measureText(dur).width + 18;
      rr(ctx, thumbX + THUMB_W - dw - 8, thumbY + THUMB_H - 32, dw, 24, 8);
      ctx.fillStyle = "rgba(0,0,0,0.78)";
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.fillText(dur, thumbX + THUMB_W - dw + 1, thumbY + THUMB_H - 14);
    }

    // Text block
    const textX = thumbX + THUMB_W + 22;
    const maxW = W - textX - 34;

    ctx.fillStyle = "#ffffff";
    ctx.font = `bold 22px ${FONT}`;
    const allLines = wrapText(ctx, cleanText(r.title), maxW);
    const titleLines = allLines.slice(0, 2);
    if (allLines.length > 2) titleLines[1] = titleLines[1].slice(0, -2) + "..";
    const ty = y + 56;
    titleLines.forEach((line, idx) => ctx.fillText(line, textX, ty + idx * 28));

    const channelY = ty + titleLines.length * 28 + 8;
    ctx.fillStyle = "#ff9ecb";
    ctx.font = `18px ${FONT}`;
    let channelText = cleanText(r.author.name);
    if (ctx.measureText(channelText).width > maxW) channelText = truncate(channelText, 34);
    ctx.fillText(channelText, textX, channelY);

    // Views with tiny play icon
    const viewsY = channelY + 28;
    ctx.fillStyle = "#4ee1ff";
    ctx.beginPath();
    ctx.moveTo(textX, viewsY - 14);
    ctx.lineTo(textX, viewsY);
    ctx.lineTo(textX + 12, viewsY - 7);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#a9a4d6";
    ctx.font = `16px ${FONT}`;
    ctx.fillText(`${formatViews(r.views)} views`, textX + 22, viewsY);
  }

  // Footer
  const fy = totalH - FOOT_H;
  const fg = ctx.createLinearGradient(W / 2 - 300, 0, W / 2 + 300, 0);
  fg.addColorStop(0, "#7c4dff");
  fg.addColorStop(1, "#ff4ecd");
  rr(ctx, W / 2 - 300, fy + 10, 600, 44, 22);
  ctx.fillStyle = fg;
  ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.textAlign = "center";
  ctx.font = `bold 20px ${FONT}`;
  ctx.fillText("Reply 1-6 to Download  |  next / prev for more", W / 2, fy + 40);
  ctx.fillStyle = "#4ee1ff";
  ctx.font = `bold 16px ${FONT}`;
  ctx.fillText("Developer: Shishir", W / 2, fy + 76);
  ctx.textAlign = "left";

  return canvas.toBuffer("image/jpeg", { quality: 0.92 });
}

// -------------------- MODULE --------------------

module.exports = {
  config: {
    name: "video",
    aliases: ["vid", "ytv2"],
    version: "2.0",
    author: "Shishir",
    countDown: 5,
    role: 0,
    shortDescription: "📹 YouTube video downloader",
    longDescription: "Search and download YouTube videos.",
    category: "media",
    guide: {
      en: "{pn} <name/link>\n{pn} <name/link> 720 (quality label)\n\nExamples:\n{prefix}video Believer\n{prefix}video https://youtube.com/watch?v=..."
    }
  },

  onStart: async function ({ message, event, args, api }) {
    const raw = args.join(" ");
    if (!raw) return message.reply("❗ Use: video <name/link>");

    const isAudio = false;
    const isVideo = true;

    let videoQuality = 480;
    const qMatch = raw.match(/\b(144|240|360|480|720|1080)\b/);
    if (qMatch) videoQuality = parseInt(qMatch[1]);

    const query = raw.replace(/-v|\b(144|240|360|480|720|1080)\b/g, "").trim();
    if (!query) return message.reply("❗ Please provide a search query or YouTube URL.");

    // Direct URL path
    if (/^https?:\/\/(www\.)?(youtube\.com|youtu\.be)/.test(query)) {
      const wait = await message.reply(`⏳ Fetching metadata...`);
      try {
        const videoId = extractVideoId(query);
        let metadata = null;

        try {
          let videoInfo = null;
          if (videoId) {
            const result = await yts({ videoId });
            if (result) videoInfo = result;
          }
          if (!videoInfo) {
            const searchResult = await yts(query);
            if (searchResult && searchResult.videos && searchResult.videos.length > 0) {
              videoInfo = searchResult.videos[0];
            }
          }
          metadata = {
            title: videoInfo?.title || "YouTube Video",
            channel: videoInfo?.author?.name || "N/A",
            duration: videoInfo?.timestamp || "N/A",
            views: videoInfo?.views || "0",
            thumbnail: videoInfo?.thumbnail || ""
          };
        } catch (e) {
          console.log("yt-search metadata failed:", e.message);
        }

        await api.unsendMessage(wait.messageID);
        const downloadWait = await message.reply(`⏳ Downloading ${isAudio ? "audio" : "video"}...`);
        await handleDownload(videoId ? `https://youtu.be/${videoId}` : query, isAudio ? "audio" : "video", message, downloadWait.messageID, metadata);
      } catch (error) {
        console.error("Metadata fetch error:", error);
        try { await api.unsendMessage(wait.messageID); } catch (e) {}
        const downloadWait = await message.reply(`⏳ Downloading...`);
        await handleDownload(query, isAudio ? "audio" : "video", message, downloadWait.messageID, null);
      }
      return;
    }

    // Search path
    try {
      const videos = await searchVideos(query, 6);
      if (videos.length === 0) return message.reply("❌ No results found.");

      const imgBuffer = await generateSearchImage(videos, query, isAudio ? "audio" : "video", isVideo ? String(videoQuality) : "HD");
      const cachePath = path.join(__dirname, "cache", `yt_search_${Date.now()}.jpg`);
      fs.ensureDirSync(path.join(__dirname, "cache"));
      fs.writeFileSync(cachePath, imgBuffer);

      const sent = await message.reply({ attachment: fs.createReadStream(cachePath) });

      global.GoatBot.onReply.set(sent.messageID, {
        commandName: "video",
        messageID: sent.messageID,
        author: event.senderID,
        data: videos,
        isAudio: isAudio,
        query: query,
        videoQuality: videoQuality
      });

      setTimeout(() => { if (fs.existsSync(cachePath)) fs.unlinkSync(cachePath); }, 10000);
    } catch (e) {
      console.error("Search error:", e);
      message.reply("⚠️ Failed to search YouTube.");
    }
  },

  onReply: async function ({ event, message, Reply, api }) {
    const { author, data, isAudio, messageID } = Reply;
    if (event.senderID !== author) return;

    const input = event.body.toLowerCase().trim();

    if (["next", "n", ">"].includes(input)) {
      return message.reply("📌 Only first 6 results shown. Try a more specific search.");
    }
    if (["prev", "p", "<"].includes(input)) {
      return message.reply("📌 This is the first page.");
    }

    const index = parseInt(event.body);
    if (isNaN(index) || index < 1 || index > data.length)
      return message.reply("❗ Reply with a number from 1–6.");

    const selected = data[index - 1];

    try { await api.unsendMessage(messageID); } catch (e) {}

    const wait = await message.reply(`⏳ Downloading ${isAudio ? "audio" : "video"}...`);

    const metadata = {
      title: selected.title,
      channel: selected.author?.name || "N/A",
      duration: selected.timestamp || "N/A",
      views: selected.views || "0",
      thumbnail: selected.thumbnail || ""
    };

    const vid = selected.videoId || extractVideoId(selected.url || "");
    const shortUrl = vid ? `https://youtu.be/${vid}` : selected.url;

    await handleDownload(shortUrl, isAudio ? "audio" : "video", message, wait.messageID, metadata);
  }
};

// -------------------- UTILS --------------------

function extractVideoId(url) {
  const regex = /(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/|youtube\.com\/v\/|youtube\.com\/shorts\/)([a-zA-Z0-9_-]{11})/;
  const match = url.match(regex);
  return match ? match[1] : null;
}

// -------------------- DOWNLOAD HANDLER --------------------

async function handleDownload(url, type, message, waitMsgID, metadata = null) {
  const cacheDir = path.join(__dirname, "cache");
  fs.ensureDirSync(cacheDir);
  const fileName = `${Date.now()}.${type === "audio" ? "mp3" : "mp4"}`;
  const filePath = path.join(cacheDir, fileName);

  try {
    const base = await getDownloadBase();
    const endpoint = type === "audio" ? "arafatadl" : "arafatdl";
    const downloadUrl = `${base}/${endpoint}?url=${encodeURIComponent(url)}`;

    console.log("📥 Downloading from:", downloadUrl);

    const response = await axios({
      url: downloadUrl,
      method: "GET",
      responseType: "arraybuffer",
      timeout: 120000
    });
    fs.writeFileSync(filePath, Buffer.from(response.data));

    try { await message.unsend(waitMsgID); } catch (e) {}

    const fileSize = (fs.statSync(filePath).size / (1024 * 1024)).toFixed(2);

    const title = metadata?.title || "YouTube Media";
    const channel = metadata?.channel || "N/A";
    const duration = metadata?.duration || "N/A";
    const views = metadata?.views ? formatViews(metadata.views) : "N/A";

    let body = `╭───────────────❍\n`;
    body += `│ 🎬 ${fancy("Video Downloaded")}\n`;
    body += `├───────────────❍\n`;
    body += `│ 🎵 ${fancy("Title")} ➜ ${title}\n`;
    body += `│ 📺 ${fancy("Channel")} ➜ ${channel}\n`;
    body += `│ ⏱ ${fancy("Duration")} ➜ ${duration}\n`;
    body += `│ 👁 ${fancy("Views")} ➜ ${views}\n`;
    body += `│ 📦 ${fancy("Size")} ➜ ${fileSize}MB\n`;
    body += `╰───────────────❍\n`;
    body += `      ⚡ ${fancy("Made by Shishir")}`;

    await message.reply({
      body: body,
      attachment: fs.createReadStream(filePath)
    });
  } catch (err) {
    console.error("Download failed:", err.message);
    try { await message.unsend(waitMsgID); } catch (e) {}
    message.reply(`❌ Download failed: ${err.message}`);
  } finally {
    setTimeout(() => { if (fs.existsSync(filePath)) fs.unlinkSync(filePath); }, 5000);
  }
}
