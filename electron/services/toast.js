"use strict";
// Pure helpers: turn a Windows toast payload (XML) into something the island can show. No Electron, no I/O.

const ENTITIES = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };
const decode = (s) =>
  s.replace(/&(#x?[0-9a-f]+|amp|lt|gt|quot|apos);/gi, (_m, e) => {
    if (e[0] === "#") {
      const code = e[1].toLowerCase() === "x" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      return Number.isFinite(code) && code > 0 && code < 0x110000 ? String.fromCodePoint(code) : "";
    }
    return ENTITIES[e.toLowerCase()] ?? "";
  });

function parseToast(xml) {
  const scenario = (/<toast\b[^>]*\bscenario\s*=\s*"([^"]+)"/i.exec(xml) || [])[1] || "";
  const binding = /<binding\b[\s\S]*?<\/binding>/i.exec(xml);
  const scope = binding ? binding[0] : xml;
  const texts = [];
  const re = /<text\b([^>]*)>([\s\S]*?)<\/text>/gi;
  let m;
  while ((m = re.exec(scope))) {
    if (/placement\s*=\s*"attribution"/i.test(m[1])) continue;
    const t = decode(m[2].replace(/<[^>]+>/g, "")).replace(/\s+/g, " ").trim();
    if (t) texts.push(t);
  }
  return { scenario: scenario.toLowerCase(), title: texts[0] || "", body: texts.slice(1).join("\n") };
}

const KNOWN = [
  [/whatsapp/i, "WhatsApp"],
  [/yourphone|phonelink|crossdevice/i, "Phone Link"],
  [/teams/i, "Microsoft Teams"],
  [/outlook|\bolk\b|hxoutlook/i, "Outlook"],
  [/discord/i, "Discord"],
  [/telegram/i, "Telegram"],
  [/skype/i, "Skype"],
  [/slack/i, "Slack"],
  [/zoom/i, "Zoom"],
  [/spotify/i, "Spotify"],
  [/gmail/i, "Gmail"],
  [/msedge|microsoft\.edge/i, "Edge"],
  [/chrome/i, "Chrome"],
  [/windowscommunicationsapps|\bmail\b/i, "Mail"],
  [/windows\.systemtoast|immersivecontrolpanel|securityhealth|windowsupdate|windows\.defender|explorer/i, "Windows"]
];

function appName(aumid) {
  for (const [re, name] of KNOWN) if (re.test(aumid)) return name;
  const tail = aumid.includes("!") ? aumid.split("!").pop() : aumid;
  const cleaned = tail.replace(/\.exe$/i, "").replace(/_[a-z0-9]{13}$/i, "").split(/[.\\/]/).filter(Boolean).pop() || "App";
  return cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
}

const CALL_APPS = new Set(["WhatsApp", "Microsoft Teams", "Phone Link", "Discord", "Telegram", "Skype", "Zoom", "Slack"]);
const CALL_TEXT = /(incoming|voice|video|group)?\s*call(ing)?\b|\bis calling\b|\bringing\b/i;
const MISSED = /missed/i;

/** call | email | reminder | system | message. `scenario="incomingCall"` is the strongest signal Windows offers. */
function categorize(app, scenario, title, body) {
  const text = `${title} ${body}`;
  if (scenario === "incomingcall") return "call";
  if (CALL_APPS.has(app) && CALL_TEXT.test(text) && !MISSED.test(text)) return "call";
  if (scenario === "reminder" || scenario === "alarm") return "reminder";
  if (app === "Outlook" || app === "Gmail" || app === "Mail") return "email";
  if (app === "Windows") return "system";
  return "message";
}

module.exports = { parseToast, appName, categorize, decode };
