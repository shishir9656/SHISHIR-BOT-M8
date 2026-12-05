const mongoose = require("mongoose");

const BankUser = mongoose.models.DiabloBankUser || mongoose.model("DiabloBankUser", new mongoose.Schema({
  userID: { type: String, required: true, unique: true },
  balance: { type: Number, default: 1000 }
}));

const LuckyStats = mongoose.models.LuckyStats || mongoose.model("LuckyStats", new mongoose.Schema({
  userID: { type: String, required: true, unique: true },
  wins: { type: Number, default: 0 },
  rounds: { type: Number, default: 0 },
  bestWin: { type: Number, default: 0 },
  spins: { type: Number, default: 30 },
  lastReset: { type: Date, default: Date.now }
}));

const emojis = ["⭐", "🔮", "💠", "✨", "👑", "💎", "🎁", "🍀"];
const MAX_SPINS = 30;
const RESET_MS = 2 * 60 * 60 * 1000; // 2 hours

function formatMoney(num) {
  num = Number(num) || 0;
  if (num >= 1e9) return (num / 1e9).toFixed(1).replace(/\.0$/, "") + "B";
  if (num >= 1e6) return (num / 1e6).toFixed(1).replace(/\.0$/, "") + "M";
  if (num >= 1e3) return (num / 1e3).toFixed(1).replace(/\.0$/, "") + "K";
  return num.toLocaleString();
}

function getTimeLeft(ms) {
  if (ms < 0) ms = 0;
  const h = Math.floor(ms / 3600000);
  const m = Math.floor((ms % 3600000) / 60000);
  return `${h}h ${m}m`;
}

module.exports = {
  config: {
    name: "spin",
    aliases: ["ls", "luckyspin"],
    version: "2.2",
    author: "SHISHIR",
    countDown: 2,
    role: 0,
    shortDescription: "Lucky Spin 2H Reset",
    category: "game",
    guide: { en: "{p}spin\n{p}spin top" }
  },

  onStart: async function ({ event, args, message, usersData }) {
    try {
      const uid = String(event.senderID);

      const user = (await BankUser.findOne({ userID: uid })) || (await BankUser.create({ userID: uid }));
      const stats = (await LuckyStats.findOne({ userID: uid })) || (await LuckyStats.create({ userID: uid }));

      // 2h reset check
      const now = Date.now();
      let diff = now - new Date(stats.lastReset).getTime();
      if (diff >= RESET_MS) {
        stats.spins = MAX_SPINS;
        stats.lastReset = now;
        await stats.save();
        diff = 0;
      }

      // ===== LEADERBOARD =====
      if (args[0] && args[0].toLowerCase() === "top") {
        const top = await LuckyStats.find().sort({ bestWin: -1 }).limit(10);
        if (!top.length) return message.reply("❌ এখনো কেউ স্পিন খেলেনি।");

        let msg = `👑 𝐒𝐇𝐈𝐒𝐇𝐈𝐑 𝐒𝐏𝐈𝐍 𝐆𝐋𝐎𝐁𝐀𝐋 𝐑𝐀𝐍𝐊𝐈𝐍𝐆 👑\n⇝━━━━━━━━━━⇜\n\n`;
        for (let i = 0; i < top.length; i++) {
          let name = "Unknown";
          try { name = (await usersData.getName(top[i].userID)) || "Unknown"; } catch (_) {}
          msg += `🏅 #${i + 1} ${name}\n💎 𝐁𝐞𝐬𝐭 𝐖𝐢𝐧: $${formatMoney(top[i].bestWin)}\n🎯 𝐓𝐨𝐭𝐚𝐥 𝐖𝐢𝐧𝐬: ${top[i].wins}\n\n`;
        }
        return message.reply(msg);
      }

      // ===== LIMIT =====
      if (stats.spins <= 0) {
        const left = RESET_MS - diff;
        return message.reply(
          `🛑 𝐒𝐇𝐈𝐒𝐇𝐈𝐑 𝐒𝐏𝐈𝐍 𝐋𝐈𝐌𝐈𝐓 𝐑𝐄𝐀𝐂𝐇𝐄𝐃!\n\n` +
          `🎯 𝐔𝐬𝐞𝐝: [ ${MAX_SPINS}/${MAX_SPINS} ]\n` +
          `⏳ আবার খেলতে পারবেন: ${getTimeLeft(left)} পরে।\n\n` +
          `👑 Type !spin top to see Global Ranking`
        );
      }

      stats.spins -= 1;
      stats.rounds += 1;

      // ===== SPIN =====
      const r1 = emojis[Math.floor(Math.random() * emojis.length)];
      const r2 = emojis[Math.floor(Math.random() * emojis.length)];
      const r3 = emojis[Math.floor(Math.random() * emojis.length)];

      let win = 0;
      let status = "💀 𝐍𝐎 𝐋𝐔𝐂𝐊";
      let color = "🔴";

      if (r1 === r2 && r2 === r3) {
        win = Math.floor(Math.random() * 90000000) + 10000000; // 10M - 100M
        status = "👑 𝐉𝐀𝐂𝐊𝐏𝐎𝐓!!!";
        color = "🟡";
        stats.wins += 1;
        if (win > stats.bestWin) stats.bestWin = win;
      } else if (r1 === r2 || r2 === r3 || r1 === r3) {
        win = Math.floor(Math.random() * 9000000) + 1000000; // 1M - 10M
        status = "👑 𝐍𝐈𝐂𝐄 𝐇𝐈𝐓!";
        color = "🟢";
        stats.wins += 1;
        if (win > stats.bestWin) stats.bestWin = win;
      }

      user.balance += win;
      await user.save();
      await stats.save();

      const winrate = stats.rounds > 0 ? ((stats.wins / stats.rounds) * 100).toFixed(1) : "0.0";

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
        `├ 💰 𝐁𝐚𝐥𝐚𝐧𝐜𝐞: $${formatMoney(user.balance)}\n` +
        `└ 🎟️ 𝐒𝐩𝐢𝐧𝐬: [ ${MAX_SPINS - stats.spins}/${MAX_SPINS} ]\n\n` +
        `👑 Type !spin top to see Global Ranking\n⇝━━━━━━━━━━⇜\n✨ 𝐏𝐨𝐰𝐞𝐫𝐞𝐝 𝐛𝐲 𝐒𝐇𝐈𝐒𝐇𝐈𝐑 ✨`;

      return message.reply(reply);
    } catch (error) {
      console.error("[SPIN ERROR]", error);
      return message.reply(`❌ Spin Error:\n${error.message}`);
    }
  }
};
