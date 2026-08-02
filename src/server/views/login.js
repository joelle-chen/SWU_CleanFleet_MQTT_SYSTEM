export function loginHtml() {
  return `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Sunway University ACVMS Access</title>
  <style>
    :root {
      color-scheme: dark;
      font-family: "Avenir Next", "Trebuchet MS", "Microsoft YaHei", sans-serif;
      --bg: #07131a;
      --bg-soft: rgba(12, 24, 31, 0.76);
      --panel: rgba(10, 20, 26, 0.84);
      --line: rgba(110, 144, 156, 0.26);
      --line-strong: rgba(246, 149, 74, 0.52);
      --text: #edf7f7;
      --muted: #8fa8ac;
      --accent: #f6954a;
      --accent-2: #47d7c4;
      --danger: #ff8577;
    }
    * { box-sizing: border-box; }
    html, body { min-height: 100%; margin: 0; background:
      radial-gradient(circle at top left, rgba(71, 215, 196, 0.16), transparent 30%),
      radial-gradient(circle at bottom right, rgba(246, 149, 74, 0.18), transparent 34%),
      linear-gradient(135deg, #041015 0%, #091922 48%, #061117 100%);
      color: var(--text);
    }
    body::before {
      content: "";
      position: fixed;
      inset: 0;
      background-image:
        linear-gradient(rgba(130, 161, 170, 0.06) 1px, transparent 1px),
        linear-gradient(90deg, rgba(130, 161, 170, 0.06) 1px, transparent 1px);
      background-size: 28px 28px;
      mask-image: linear-gradient(to bottom, rgba(0, 0, 0, 0.75), transparent 92%);
      pointer-events: none;
    }
    body {
      display: grid;
      place-items: center;
      padding: 24px;
    }
    .shell {
      position: relative;
      width: min(1140px, 100%);
      min-height: min(760px, calc(100vh - 48px));
      display: grid;
      grid-template-columns: 1.15fr minmax(360px, 420px);
      overflow: hidden;
      border: 1px solid rgba(143, 168, 172, 0.18);
      border-radius: 28px;
      background: rgba(3, 11, 15, 0.62);
      box-shadow: 0 30px 100px rgba(0, 0, 0, 0.45);
      backdrop-filter: blur(18px);
    }
    .hero {
      position: relative;
      padding: 42px 42px 38px;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      border-right: 1px solid rgba(143, 168, 172, 0.16);
      background:
        linear-gradient(180deg, rgba(6, 15, 20, 0.55), rgba(6, 15, 20, 0.15)),
        radial-gradient(circle at 78% 18%, rgba(246, 149, 74, 0.18), transparent 22%),
        radial-gradient(circle at 18% 72%, rgba(71, 215, 196, 0.18), transparent 20%);
    }
    .hero::after {
      content: "";
      position: absolute;
      inset: 28px;
      border: 1px solid rgba(143, 168, 172, 0.08);
      border-radius: 24px;
      pointer-events: none;
    }
    .eyebrow {
      display: inline-flex;
      align-items: center;
      gap: 10px;
      padding: 8px 14px;
      border: 1px solid rgba(71, 215, 196, 0.25);
      border-radius: 999px;
      background: rgba(8, 21, 28, 0.72);
      color: var(--accent-2);
      font-size: 12px;
      letter-spacing: 0.16em;
      text-transform: uppercase;
    }
    .hero h1 {
      max-width: 10ch;
      margin: 22px 0 18px;
      font-size: clamp(42px, 5vw, 68px);
      line-height: 0.96;
      letter-spacing: -0.04em;
    }
    .hero p {
      max-width: 54ch;
      margin: 0;
      color: var(--muted);
      font-size: 16px;
      line-height: 1.7;
    }
    .hero-grid {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 14px;
      margin-top: 28px;
    }
    .hero-card {
      padding: 18px 16px;
      border: 1px solid rgba(143, 168, 172, 0.16);
      border-radius: 20px;
      background: rgba(8, 19, 24, 0.56);
    }
    .hero-card span {
      display: block;
      color: var(--muted);
      font-size: 12px;
      letter-spacing: 0.08em;
      text-transform: uppercase;
    }
    .hero-card strong {
      display: block;
      margin-top: 10px;
      font-size: 24px;
      font-weight: 700;
    }
    .hero-footer {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 16px;
      margin-top: 34px;
    }
    .blurb {
      padding: 18px 20px;
      border-left: 2px solid rgba(246, 149, 74, 0.72);
      background: rgba(8, 18, 24, 0.62);
      color: #dfeceb;
      font-size: 14px;
      line-height: 1.65;
    }
    main {
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 34px;
      background: linear-gradient(180deg, rgba(9, 17, 23, 0.92), rgba(6, 14, 18, 0.86));
    }
    .panel {
      width: min(100%, 360px);
      padding: 28px;
      border: 1px solid rgba(143, 168, 172, 0.18);
      border-radius: 24px;
      background: var(--panel);
      box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.03);
    }
    .panel h2 {
      margin: 0;
      font-size: 30px;
      letter-spacing: -0.03em;
    }
    .panel p {
      margin: 10px 0 0;
      color: var(--muted);
      font-size: 14px;
      line-height: 1.6;
    }
    .status-strip {
      display: flex;
      justify-content: space-between;
      gap: 12px;
      margin: 22px 0 18px;
      padding: 12px 14px;
      border: 1px solid rgba(143, 168, 172, 0.14);
      border-radius: 16px;
      background: rgba(7, 18, 23, 0.85);
      font-size: 12px;
      color: var(--muted);
    }
    .status-strip strong {
      display: block;
      margin-top: 4px;
      color: var(--text);
      font-size: 14px;
    }
    label {
      display: block;
      margin: 14px 0 7px;
      color: #c5d7d8;
      font-size: 12px;
      letter-spacing: 0.08em;
      text-transform: uppercase;
    }
    input {
      width: 100%;
      min-height: 46px;
      padding: 12px 14px;
      border: 1px solid rgba(143, 168, 172, 0.18);
      border-radius: 14px;
      background: rgba(7, 17, 22, 0.88);
      color: var(--text);
      font: inherit;
      outline: none;
      transition: border-color .2s ease, box-shadow .2s ease, transform .2s ease;
    }
    input:focus {
      border-color: rgba(71, 215, 196, 0.62);
      box-shadow: 0 0 0 4px rgba(71, 215, 196, 0.08);
      transform: translateY(-1px);
    }
    button {
      width: 100%;
      min-height: 48px;
      margin-top: 18px;
      border: 1px solid var(--line-strong);
      border-radius: 14px;
      background: linear-gradient(135deg, #f6954a 0%, #ffb16a 100%);
      color: #0b1418;
      font: inherit;
      font-weight: 800;
      letter-spacing: 0.04em;
      text-transform: uppercase;
      cursor: pointer;
      transition: transform .2s ease, box-shadow .2s ease;
      box-shadow: 0 16px 34px rgba(246, 149, 74, 0.22);
    }
    button:hover {
      transform: translateY(-1px);
      box-shadow: 0 20px 40px rgba(246, 149, 74, 0.28);
    }
    #error {
      min-height: 20px;
      margin-top: 14px;
      color: var(--danger);
      font-size: 13px;
    }
    .hint {
      margin-top: 18px;
      color: var(--muted);
      font-size: 12px;
      line-height: 1.65;
    }
    @media (max-width: 920px) {
      .shell { grid-template-columns: 1fr; min-height: auto; }
      .hero { min-height: 420px; border-right: 0; border-bottom: 1px solid rgba(143, 168, 172, 0.16); }
    }
    @media (max-width: 640px) {
      body { padding: 12px; }
      .hero, main { padding: 22px; }
      .hero-grid, .hero-footer { grid-template-columns: 1fr; }
      .panel { padding: 22px; }
    }
  </style>
</head>
<body>
  <div class="shell">
    <section class="hero">
      <div>
        <div class="eyebrow">Sunway University Operations Layer</div>
        <h1>Autonomous Cleaning Vehicle Monitoring System</h1>
        <p>Monitor autonomous cleaning vehicles, inspect live telemetry, and coordinate protected control actions for the Sunway University campus fleet in Malaysia.</p>
        <div class="hero-grid">
          <div class="hero-card"><span>Vehicles</span><strong>50</strong></div>
          <div class="hero-card"><span>Policy</span><strong>TLS + ACL</strong></div>
          <div class="hero-card"><span>Campus</span><strong>Sunway</strong></div>
        </div>
      </div>
      <div class="hero-footer">
        <div class="blurb">Live fleet routing, command dispatch, and telemetry ingestion stay inside an isolated local demo environment prepared for Sunway University research and presentation use.</div>
        <div class="blurb">Use this workspace to prototype eavesdropping, spoofing, and denial-of-service scenarios without touching your original project deployment.</div>
      </div>
    </section>
    <main>
      <section class="panel">
        <h2>Operator Access</h2>
        <p>Sign in to the Sunway University monitoring console.</p>
        <div class="status-strip">
          <div><span>Campus</span><strong>Sunway</strong></div>
          <div><span>Mode</span><strong>Isolated</strong></div>
        </div>
        <label>Username</label><input id="username" autocomplete="username" value="18588889999">
        <label>Password</label><input id="password" type="password" autocomplete="current-password">
        <button id="loginButton">Enter Console</button>
        <div id="error"></div>
        <div class="hint">Default cookies, data files, MQTT, and ZMQ endpoints are isolated from the original BrainStorm project.</div>
      </section>
    </main>
  </div>
  <script>
    async function login() {
      document.getElementById("error").textContent = "";
      const res = await fetch("/api/login", { method:"POST", headers:{"content-type":"application/json"}, body:JSON.stringify({ username:document.getElementById("username").value, password:document.getElementById("password").value }) });
      if (res.ok) location.href = "/";
      else document.getElementById("error").textContent = "Invalid username or password";
    }
    document.getElementById("loginButton").onclick = login;
    document.getElementById("password").addEventListener("keydown", event => { if (event.key === "Enter") login(); });
  </script>
</body>
</html>`;
}
