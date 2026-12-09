
"use strict";

// Pure Windows toast parsing helpers.

const ENTITIES = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'"
};

const decode = (s) =>
  s.replace(
    /&(#x?[0-9a-f]+|amp|lt|gt|quot|apos);/gi,
    (_m, e) => {
      if (e[0] === "#") {
        const code =
          e[1].toLowerCase() === "x"
            ? parseInt(e.slice(2), 16)
            : parseInt(e.slice(1), 10);

        return Number.isFinite(code) &&
          code > 0 &&
          code < 0x110000
          ? String.fromCodePoint(code)
          : "";
      }

      return ENTITIES[e.toLowerCase()] ?? "";
    }
  );

function parseToast(xml) {
  const scenario =
    (/<toast\b[^>]*\bscenario\s*=\s*"([^"]+)"/i.exec(xml) || [])[1] || "";

  const binding = /<binding\b[\s\S]*?<\/binding>/i.exec(xml);
  const scope = binding ? binding[0] : xml;

  const texts = [];
  const re = /<text\b([^>]*)>([\s\S]*?)<\/text>/gi;

  let m;

  while ((m = re.exec(scope))) {
    if (/placement\s*=\s*"attribution"/i.test(m[1])) {
      continue;
    }

    const value = decode(
      m[2].replace(/<[^>]+>/g, "")
    )
      .replace(/\s+/g, " ")
      .trim();

    if (value) texts.push(value);
  }

  return {
    scenario: scenario.toLowerCase(),
    title: texts[0] || "",
    body: texts.slice(1).join("\n")
  };
}

// Recognize forwarded Phone Link notifications explicitly.
const KNOWN = [
  // WhatsApp forwarded through Phone Link.
  [
    /yourphone.*(?:whatsapp|com\.whatsapp)|(?:whatsapp|com\.whatsapp).*yourphone/i,
    "WhatsApp"
  ],

  // Native WhatsApp.
  [/whatsapp|com\.whatsapp/i, "WhatsApp"],

  // Other applications.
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
  [
    /windows\.systemtoast|immersivecontrolpanel|securityhealth|windowsupdate|windows\.defender|explorer/i,
    "Windows"
  ]
];

function appName(aumid) {
  const value = String(aumid || "");

  for (const [re, name] of KNOWN) {
    if (re.test(value)) return name;
  }

  const tail = value.includes("!")
    ? value.split("!").pop()
    : value;

  const cleaned = tail
    .replace(/\.exe$/i, "")
    .replace(/_[a-z0-9]{13}$/i, "")
    .split(/[.\\/]/)
    .filter(Boolean)
    .pop() || "App";

  return cleaned.charAt(0).toUpperCase() +
    cleaned.slice(1);
}

const CALL_APPS = new Set([
  "WhatsApp",
  "Microsoft Teams",
  "Phone Link",
  "Discord",
  "Telegram",
  "Skype",
  "Zoom",
  "Slack"
]);

const CALL_TEXT =
  /\b(incoming\s+)?(voice|video|group)?\s*call\b|\bis calling\b|\bcalling you\b|\bring(?:ing)?\b/i;

const MISSED_CALL =
  /\bmissed\b[\s\S]{0,80}\bcall\b|\bcall\b[\s\S]{0,80}\bmissed\b/i;

const GENERIC =
  /^(whatsapp|microsoft teams|phone link|discord|telegram|skype|zoom|slack|missed calls?|missed voice call|missed video call|incoming call|voice call|video call|group call|call)$/i;

function cleanCaller(value) {
  return String(value || "")
    .replace(/^\s*[\[(]?\+?\d[\d\s().-]{5,}[\])]?\s*[|:—-]\s*/i, "")
    .replace(/^\s*(?:missed\s+)?(?:(?:voice|video)\s+)?calls?\s*(?:from|by)?\s*/i, "")
    .replace(/^\s*(?:from|by)\s+/i, "")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^[\s,;|:-]+|[\s,;|:-]+$/g, "");
}

function extractCaller(title, body) {
  const combined = `${title || ""} ${body || ""}`
    .replace(/\s+/g, " ")
    .trim();

  const patterns = [
    /\bmissed\s+(?:(?:voice|video)\s+)?calls?\s+(?:from\s+)?(.+)$/i,
    /\b(?:(?:voice|video)\s+)?missed\s+call\s+(?:from|by)\s+(.+)$/i,
    /\b(?:voice|video|group)\s+call\s+(?:from|with)\s+(.+)$/i,
    /\b(.+?)\s+(?:is calling|calling you)\b/i
  ];

  for (const pattern of patterns) {
    const match = pattern.exec(combined);

    if (match?.[1]) {
      const candidate = cleanCaller(match[1]);

      if (candidate && !GENERIC.test(candidate)) {
        return candidate.slice(0, 100);
      }
    }
  }

  const candidate = cleanCaller(title);

  if (
    candidate &&
    !GENERIC.test(candidate) &&
    !/^[+()\d\s.-]+$/.test(candidate)
  ) {
    return candidate.slice(0, 100);
  }

  return "";
}

function getCallDetails(title, body) {
  const text = `${title || ""} ${body || ""}`
    .replace(/\s+/g, " ")
    .trim();

  const missed = MISSED_CALL.test(text);

  if (!CALL_TEXT.test(text) && !missed) {
    return null;
  }

  const video = /\bvideo\b/i.test(text);
  const voice = /\bvoice\b/i.test(text);
  const group = /\bgroup\b/i.test(text);

  const kind = video
    ? "video"
    : voice
      ? "voice"
      : group
        ? "group"
        : "audio";

  const caller = extractCaller(title, body);

  const label = missed
    ? `Missed ${kind === "audio" ? "" : kind + " "}call`
    : kind === "audio"
      ? "Incoming call"
      : `${kind[0].toUpperCase()}${kind.slice(1)} call`;

  return {
    caller,
    kind,
    missed,
    label
  };
}

function categorize(app, scenario, title, body) {
  const details = getCallDetails(title, body);

  if (details?.missed) return "message";

  if (scenario === "incomingcall") {
    return "call";
  }

  if (CALL_APPS.has(app) && details) {
    return "call";
  }

  if (
    scenario === "reminder" ||
    scenario === "alarm"
  ) {
    return "reminder";
  }

  if (
    app === "Outlook" ||
    app === "Gmail" ||
    app === "Mail"
  ) {
    return "email";
  }

  if (app === "Windows") {
    return "system";
  }

  return "message";
}

module.exports = {
  parseToast,
  appName,
  categorize,
  decode,
  getCallDetails
};
