const express = require("express");
const app = express();

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// সহজ সিকিউরিটি টোকেন (দূর থেকে কন্ট্রোল করার জন্য নিজের মতো বদলে নেবেন)
const BOT_KEY = process.env.BOT_KEY || "my-secret-bot-key";

let commandQueue = [];
let latestStatus = {
  lastCommand: null,
  lastReply: "Ready",
  lastMood: "idle",
  updatedAt: new Date().toISOString()
};

function checkAuth(req, res, next) {
  const key = req.headers["x-bot-key"] || req.query.key || req.body.key;
  if (key !== BOT_KEY) {
    return res.status(401).json({ error: "Unauthorized: invalid bot key" });
  }
  next();
}

// হেলথ চেক (পাবলিক)
app.get("/health", (req, res) => {
  res.json({ ok: true, service: "companion-robot-server" });
});

// ফোন বা ব্রাউজার থেকে দ্রুত কমান্ড পাঠানোর সহজ UI
app.get("/", (req, res) => {
  res.send(`
    <!doctype html>
    <html>
    <head>
      <meta charset="utf-8" />
      <meta name="viewport" content="width=device-width, initial-scale=1" />
      <title>Robot Remote Control</title>
      <style>
        body { font-family: sans-serif; max-width: 480px; margin: 30px auto; padding: 16px; background: #111; color: #eee; }
        input, select, button { width: 100%; padding: 10px; margin: 8px 0; border-radius: 8px; border: 1px solid #444; background: #222; color: #fff; font-size: 15px; }
        button { background: #2563eb; border: none; font-weight: bold; cursor: pointer; }
        pre { background: #1b1b1b; padding: 12px; border-radius: 8px; overflow-x: auto; font-size: 13px; }
      </style>
    </head>
    <body>
      <h2>Companion Robot Control</h2>
      <label>Bot Key</label>
      <input id="key" type="password" value="my-secret-bot-key" />

      <label>Mood / Action</label>
      <select id="mood">
        <option value="happy">Happy</option>
        <option value="listening">Listening</option>
        <option value="speaking">Speaking</option>
        <option value="blink">Blink</option>
        <option value="idle">Idle</option>
      </select>

      <label>Message / Command</label>
      <input id="msg" type="text" placeholder="যেমন: Hello! কেমন আছো?" />

      <button onclick="sendCmd()">Send to Robot</button>
      <pre id="out">Ready...</pre>

      <script>
        async function sendCmd() {
          const key = document.getElementById("key").value;
          const mood = document.getElementById("mood").value;
          const message = document.getElementById("msg").value;

          const res = await fetch("/command", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "x-bot-key": key
            },
            body: JSON.stringify({ mood, message })
          });
          const data = await res.json();
          document.getElementById("out").textContent = JSON.stringify(data, null, 2);
        }
      </script>
    </body>
    </html>
  `);
});

// দূর থেকে কমান্ড পাঠানো (ফোন / ওয়েব / AI ব্রিজ)
app.post("/command", checkAuth, (req, res) => {
  const { message = "", mood = "happy", speak = true } = req.body;

  // এখানে ভবিষ্যতে AI রেসপন্স যুক্ত করা যাবে; আপাতত একটি পরিষ্কার উত্তর তৈরি হচ্ছে
  const replyText = message.trim()
    ? `Shunchi: ${message.trim()}`
    : `Mood set to ${mood}`;

  const item = {
    id: Date.now(),
    mood,
    message: message.trim(),
    reply: replyText,
    speak: Boolean(speak),
    createdAt: new Date().toISOString()
  };

  commandQueue.push(item);
  latestStatus = {
    lastCommand: item.message,
    lastReply: item.reply,
    lastMood: item.mood,
    updatedAt: item.createdAt
  };

  res.json({ queued: true, item });
});

// ESP32-S3 এখান থেকে পরবর্তী কমান্ড নিয়ে যাবে
app.get("/next", checkAuth, (req, res) => {
  const nextItem = commandQueue.shift() || null;
  res.json({
    hasCommand: Boolean(nextItem),
    command: nextItem
  });
});

// বর্তমান স্ট্যাটাস দেখার রুট
app.get("/status", checkAuth, (req, res) => {
  res.json({
    pendingCount: commandQueue.length,
    latestStatus
  });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
