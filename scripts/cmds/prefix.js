const fs = require("fs-extra");
const path = require("path");
const axios = require("axios");
const moment = require("moment-timezone");

const gifs = [
  "https://files.catbox.moe/xsae8p.tmp",
  "https://files.catbox.moe/j02u73.tmp"
];

async function getVideo(){
  const url = gifs[Math.floor(Math.random()*gifs.length)];
  const p = path.join(__dirname,"cache",`pref_${Date.now()}.mp4`);
  await fs.ensureDir(path.dirname(p));
  const res = await axios({url, method:"GET", responseType:"stream"});
  const w = fs.createWriteStream(p);
  res.data.pipe(w);
  await new Promise(r=>w.on("finish",r));
  return fs.createReadStream(p);
}

module.exports = {
 config:{name:"prefix",version:"8.0-BOX-FIX",author:"SHISHIR",countDown:5,role:0},
 langs:{
  en:{
   usage:"❌ Use: prefix <new> | reset | <new> -g",
   reset:"✅ Reset → %1",
   onlyAdmin:"⛔ Only admin can change global",
   confirmGlobal:"🌐 Global change? React ✅",
   confirmThisThread:"👥 Group change? React ✅",
   successGlobal:"✅ GLOBAL → %1",
   successThisThread:"✅ GROUP → %1"
  }
 },
 onStart: async function({message,role,args,commandName,event,threadsData,getLang}){
  if(!args[0]) return message.reply(getLang("usage"));
  if(args[0]=="reset"){ await threadsData.set(event.threadID,null,"data.prefix"); return message.reply(getLang("reset",global.GoatBot.config.prefix)); }
  const newPrefix=args[0], setGlobal=args[1]=="-g";
  if(setGlobal && role<2) return message.reply(getLang("onlyAdmin"));
  message.reply({body: setGlobal?getLang("confirmGlobal"):getLang("confirmThisThread"), attachment: await getVideo()}, (err,info)=>{
   global.GoatBot.onReaction.set(info.messageID,{commandName, author:event.senderID, newPrefix, setGlobal});
  });
 },
 onReaction: async function({event,message,threadsData,Reaction,getLang}){
  if(event.userID!==Reaction.author) return;
  global.GoatBot.onReaction.delete(event.messageID);
  if(Reaction.setGlobal){ global.GoatBot.config.prefix=Reaction.newPrefix; fs.writeFileSync(global.client.dirConfig, JSON.stringify(global.GoatBot.config,null,2)); return message.reply(getLang("successGlobal",Reaction.newPrefix)); }
  await threadsData.set(event.threadID,Reaction.newPrefix,"data.prefix");
  return message.reply(getLang("successThisThread",Reaction.newPrefix));
 },
 onChat: async function({event,message,threadsData}){
  if(event.body?.toLowerCase()!=="prefix") return;
  const systemPrefix=global.GoatBot.config.prefix;
  const groupPrefix=global.utils.getPrefix(event.threadID);
  const tData=await threadsData.get(event.threadID);
  const groupName=tData?.threadName||"Unknown Group";
  const time=moment().tz("Asia/Dhaka").format("hh:mm:ss A");
  const date=moment().tz("Asia/Dhaka").format("DD/MM/YYYY");
  const owner="SHISHIR";

  return message.reply({
   body: `╭━━━〔《𓆩𝐏𝐑𝐄𝐅𝐈𝐗𓆪》〕━━━╮
┃ 🏷️ 𓆩𝐆𝐑𝐎𝐔𝐏𓆪: 《𓆩${groupName}𓆪》
┃ 🔰 𓆩𝐒𝐘𝐒𝐓𝐄𝐌𓆪: 《${systemPrefix}》
┃ 💬 𓆩𝐆𝐑𝐎𝐔𝐏𓆪: 《${groupPrefix}》
┃ ⏰ 𓆩𝐓𝐈𝐌𝐄𓆪: 《𓆩${time}𓆪》
┃ 📅 𓆩𝐃𝐀𝐓𝐄𓆪:𓆩${date}𓆪
┃ 👑 𓆩𝐎𝐖𝐍𝐄𝐑𓆪: 《𓆩${owner}𓆪》
┃ ⚡ 𓆩𝐒𝐓𝐀𝐓𝐔𝐒𓆪: 《𓆩𝐎𝐍𝐋𝐈𝐍𝐄𓆪》
╰━━━〔《𓆩𝑺𝑯𝑰𝑺𝑯𝑰𝑹𓆪》〕━━━╯`,
   attachment: await getVideo()
  });
 }
};
