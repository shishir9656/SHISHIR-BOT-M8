const fs = require("fs-extra");
const path = require("path");
const axios = require("axios");
const moment = require("moment-timezone");

const gifList = [
  "https://i.imgur.com/VCbxwsP.mp4",
  "https://i.imgur.com/ouFrbmU.mp4"
];

async function getVideo() {
  for (let i = 0; i < 2; i++) {
    try {
      const url = gifList[Math.floor(Math.random() * gifList.length)];
      const cachePath = path.join(__dirname, "cache", `prefix_${Date.now()}_${i}.mp4`);
      await fs.ensureDir(path.join(__dirname, "cache"));
      const res = await axios.get(url, {
        responseType: "arraybuffer",
        timeout: 30000,
        headers: { "User-Agent": "Mozilla/5.0" }
      });
      await fs.writeFile(cachePath, res.data);
      return fs.createReadStream(cachePath);
    } catch (e) {
      continue;
    }
  }
  return null;
}

module.exports = {
  config: { name: "prefix", version: "12.0-IMGUR-ONLY", author: "SHISHIR", countDown: 5, role: 0, category: "config" },
  langs: {
    en: {
      usage: "❌ Use: prefix <new> | reset | <new> -g",
      reset: "✅ Reset → %1", onlyAdmin: "⛔ Only admin",
      confirmGlobal: "🌐 Global change? React ✅", confirmThisThread: "👥 Group change? React ✅",
      successGlobal: "✅ GLOBAL → %1", successThisThread: "✅ GROUP → %1"
    }
  },
  onStart: async function ({ message, role, args, commandName, event, threadsData, getLang }) {
    if (!args[0]) return message.reply(getLang("usage"));
    if (args[0] == 'reset') { await threadsData.set(event.threadID, null, "data.prefix"); return message.reply(getLang("reset", global.GoatBot.config.prefix)); }
    const newPrefix = args[0], setGlobal = args[1] === "-g";
    if (setGlobal && role < 2) return message.reply(getLang("onlyAdmin"));
    const vid = await getVideo();
    message.reply({ body: setGlobal ? getLang("confirmGlobal") : getLang("confirmThisThread"), attachment: vid || undefined }, (err, info) => {
      if (!err && info) global.GoatBot.onReaction.set(info.messageID, { commandName, author: event.senderID, newPrefix, setGlobal });
    });
  },
  onReaction: async function ({ event, message, threadsData, Reaction, getLang }) {
    if (event.userID !== Reaction.author) return;
    global.GoatBot.onReaction.delete(event.messageID);
    if (Reaction.setGlobal) { global.GoatBot.config.prefix = Reaction.newPrefix; fs.writeFileSync(global.client.dirConfig, JSON.stringify(global.GoatBot.config, null, 2)); return message.reply(getLang("successGlobal", Reaction.newPrefix)); }
    await threadsData.set(event.threadID, Reaction.newPrefix, "data.prefix");
    return message.reply(getLang("successThisThread", Reaction.newPrefix));
  },
  onChat: async function ({ event, message, threadsData }) {
    if (event.body?.toLowerCase().trim() !== "prefix") return;
    const systemPrefix = global.GoatBot.config.prefix;
    const groupPrefix = global.utils.getPrefix(event.threadID);
    const threadInfo = await threadsData.get(event.threadID);
    const groupName = threadInfo?.threadName || "Unknown Group";
    const time = moment().tz("Asia/Dhaka").format("hh:mm A");
    const date = moment().tz("Asia/Dhaka").format("DD MMM YYYY");
    const owner = global.GoatBot.config.adminName || "SHISHIR";
    const body = `╭━━━〔《𓆩𝐏𝐑𝐄𝐅𝐈𝐗𓆪》〕━━━╮\n┃ 🏷️ 𓆩𝐆𝐑𝐎𝐔𝐏𓆪: 《𓆩${groupName}𓆪》\n┃ 🔰 𓆩𝐒𝐘𝐒𝐓𝐄𝐌𓆪: 《${systemPrefix}》\n┃ 💬 𓆩𝐆𝐑𝐎𝐔𝐏𓆪: 《${groupPrefix}》\n┃ ⏰ 𓆩𝐓𝐈𝐌𝐄𓆪: 《𓆩${time}𓆪》\n┃ 📅 𓆩𝐃𝐀𝐓𝐄𓆪:𓆩${date}𓆪\n┃ 👑 𓆩𝐎𝐖𝐍𝐄𝐑𓆪: 《𓆩${owner}𓆪》\n┃ ⚡ 𓆩𝐒𝐓𝐀𝐓𝐔𝐒𓆪: 《𓆩𝐎𝐍𝐋𝐈𝐍𝐄𓆪》\n╰━━━〔《𓆩𝑺𝑯𝑰𝑺𝑯𝑰𝑹𓆪》〕━━━╯`;
    const vid = await getVideo();
    return message.reply(vid ? { body, attachment: vid } : body);
  }
};
