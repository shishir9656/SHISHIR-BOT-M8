"use strict";

/*
 * SHISHIR SPIN (no mongoose, no external packages)
 * Uses only usersData, the same API as your first spin file.
 * Data saved in: userData.data.luckySpin
 */

const emojis = ["💠", "🔷", "🔮", "✨", "🌙", "⭐", "💎", "👑", "🎁", "🍀"];
const MAX_SPINS = 30;
const RESET_MS = 2 * 60 * 60 * 1000; // 2 hours
const SPIN_FRAMES = 4;
const SPIN_DELAY_MS = 450;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const pick = () => emojis[Math.floor(Math.random() * emojis.length)];
const randomRow = () => [pick(), pick(), pick()];
const spinFrameText = (row) => `🔮 Spinning...\n\n┃ ${row.join(" ┃ ")} ┃`;

function formatMoney(num) {
  num = Number(num) || 0;
  if (num >= 1e12) return (num / 1e12).toFixed(1).replace(/\.0$/, "") + "T";
  if (num >= 1e9) return (num / 1e9).toFixed(1).replace(/\.0$/, "") + "B";
  if (num >= 1e6) return (num / 1e6).toFixed(1).replace(/\.0$/, "") + "M";
  if (num >= 1e3) return (num / 1e3).toFixed(1).replace(/\.0$/, "") + "K";
  return Math.floor(num).toLocaleString();
}

function getTimeLeft(ms) {
  if (ms < 0) ms = 0;
  const h = Math.floor(ms / 3600000);
  const m = Math.floor((ms % 3600000) / 60000);
  return `${h}h ${m}m`;
}

function readStats(data) {
  const s = data && typeof data.luckySpin === "object" && data.luckySpin ? data.luckySpin : {};
  return {
    wins: Number(s.wins) || 0,
    rounds: Number(s.rounds) || 0,
    bestWin: Number(s.bestWin) || 0,
    spins: s.spins === undefined ? MAX_SPINS : Number(s.spins),
    lastReset: Number(s.lastReset) || Date.now(),
  };
}

module.exports = {
  config: {
    name: "spin",
    aliases: ["ls", "luckyspin"],
    version: "3.0",
    author: "SHISHIR",
    countDown: 2,
    role: 0,
    shortDescription: "Lucky Spin 2H Reset",
    category: "game",
    guide: { en: "{p}spin\n{p}spin top" },
  },

  onStart: async function ({ api, event, args, message, usersData }) {
    try {
      const uid = String(event.senderID);

      /* ===== LEADERBOARD ===== */
      if (args[0] && args[0].toLowerCase() === "top") {
        const all = (await usersData.getAll()) || [];
        const top = [];

        for (const u of all) {
          if (!u || !u.userID) continue;
          const s = readStats(u.data);
          if (s.rounds <= 0) continue;
          top.push({ name: u.name || "Unknown", ...s });
        }

        top.sort((a, b) => b.bestWin - a.bestWin);

        if (!top.length) return message.reply("❌ এখনো কেউ স্পিন খেলেনি।");

        let msg = `👑 𝐒𝐇𝐈𝐒𝐇𝐈𝐑 𝐒𝐏𝐈𝐍 𝐆𝐋𝐎𝐁𝐀𝐋 𝐑𝐀𝐍𝐊𝐈𝐍𝐆 👑\n⇝━━━━━━━━━━⇜\n\n`;
        top.slice(0, 10).forEach((t, i) => {
          msg +=
            `🏅 #${i + 1} ${t.name}\n` +
            `💎 𝐁𝐞𝐬𝐭 𝐖𝐢𝐧: $${formatMoney(t.bestWin)}\n` +
            `🎯 𝐓𝐨𝐭𝐚𝐥 𝐖𝐢𝐧𝐬: ${t.wins}\n\n`;
        });
        return message.reply(msg);
      }

      /* ===== LOAD USER ===== */
      const userData = (await usersData.get(uid)) || {};
      if (!userData.data || typeof userData.data !== "object") userData.data = {};

      const stats = readStats(userData.data);
      const now = Date.now();

      /* ===== 2h RESET ===== */
      if (now - stats.lastReset >= RESET_MS) {
        stats.spins = MAX_SPINS;
        stats.lastReset = now;
      }

      /* ===== LIMIT ===== */
      if (stats.spins <= 0) {
        const left = RESET_MS - (now - stats.lastReset);
        return message.reply(
          `🛑 𝐒𝐇𝐈𝐒𝐇𝐈𝐑 𝐒𝐏𝐈𝐍 𝐋𝐈𝐌𝐈𝐓 𝐑𝐄𝐀𝐂𝐇𝐄𝐃!\n\n` +
            `🎯 𝐔𝐬𝐞𝐝: [ ${MAX_SPINS}/${MAX_SPINS} ]\n` +
            `⏳ আবার খেলতে পারবেন: ${getTimeLeft(left)} পরে।\n\n` +
            `👑 Type !spin top to see Global Ranking`
        );
      }

      /* ===== ANIMATION (safe) ===== */
      let info = null;
      try {
        info = await message.reply(spinFrameText(randomRow()));
      } catch (_) {}

      if (info && info.messageID && typeof api.editMessage === "function") {
        for (let i = 0; i < SPIN_FRAMES; i++) {
          await sleep(SPIN_DELAY_MS);
          try {
            await api.editMessage(spinFrameText(randomRow()), info.messageID);
          } catch (_) {
            break;
          }
        }
      }

      /* ===== SPIN ===== */
      stats.spins -= 1;
      stats.rounds += 1;

      const [r1, r2, r3] = randomRow();

      let win = 0;
      let status = "💀 𝐍𝐎 𝐋𝐔𝐂𝐊";
      let color = "🔴";

      if (r1 === r2 && r2 === r3) {
        win = Math.floor(Math.random() * 90000000) + 10000000; // 10M - 100M
        status = "👑 𝐉𝐀𝐂𝐊𝐏𝐎𝐓!!!";
        color = "🟡";
        stats.wins += 1;
      } else if (r1 === r2 || r2 === r3 || r1 === r3) {
        win = Math.floor(Math.random() * 9000000) + 1000000; // 1M - 10M
        status = "👑 𝐍𝐈𝐂𝐄 𝐇𝐈𝐓!";
        color = "🟢";
        stats.wins += 1;
      }

      if (win > stats.bestWin) stats.bestWin = win;

      const newMoney = (Number(userData.money) || 0) + win;
      userData.data.luckySpin = stats;

      await usersData.set(uid, {
        money: newMoney,
        data: userData.data,
      });

      const winrate = ((stats.wins / stats.rounds) * 100).toFixed(1);

      const reply =
        `🔮 ═══ 𝐒𝐇𝐈𝐒𝐇𝐈𝐑 𝐒𝐏𝐈𝐍 𝐑𝐄𝐒𝐔𝐋𝐓 ═══ 🔮\n` +
        `┃ ${r1} ┃ ${r2} ┃ ${r3} ┃\n\n` +
        `${status}\n` +
        `${color} ${win > 0 ? "𝐖𝐨𝐧" : "𝐋𝐨𝐬𝐭"}: $${formatMoney(win)}\n\n` +
        `📊 𝐘𝐎𝐔𝐑 𝐒𝐏𝐈𝐍 𝐒𝐓𝐀𝐓𝐒\n` +
        `├ 🏆 𝐖𝐢𝐧𝐬: ${stats.wins}\n` +
        `├ 🎯 𝐑𝐨𝐮𝐧𝐝𝐬: ${stats.rounds}\n` +
        `├ 📈 𝐖𝐢𝐧 𝐑𝐚𝐭𝐞: ${winrate}%\n` +
        `├ 🔥 𝐁𝐞𝐬𝐭 𝐖𝐢𝐧: $${formatMoney(stats.bestWin)}\n` +
        `├ 💰 𝐁𝐚𝐥𝐚𝐧𝐜𝐞: $${formatMoney(newMoney)}\n` +
        `└ 🎟️ 𝐒𝐩𝐢𝐧𝐬: [ ${MAX_SPINS - stats.spins}/${MAX_SPINS} ]\n\n` +
        `👑 Type !spin top to see Global Ranking\n` +
        `⇝━━━━━━━━━━⇜\n` +
        `✨ 𝐏𝐨𝐰𝐞𝐫𝐞𝐝 𝐛𝐲 𝐒𝐇𝐈𝐒𝐇𝐈𝐑`;

      if (info && info.messageID && typeof api.editMessage === "function") {
        try {
          return await api.editMessage(reply, info.messageID);
        } catch (_) {}
      }
      return message.reply(reply);
    } catch (error) {
      console.error("[SPIN ERROR]", error);
      return message.reply(`❌ Spin Error:\n${error.message}`);
    }
  },
};
