export function dashboardShellHtml() {
  return `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Sunway University ACVMS Console</title>
  <style>
    :root {
      color-scheme: dark;
      font-family: "Avenir Next", "Trebuchet MS", "Microsoft YaHei", sans-serif;
      --bg: #061116;
      --bg-soft: #091820;
      --panel: rgba(7, 17, 22, 0.88);
      --panel-strong: rgba(10, 22, 28, 0.96);
      --panel-alt: rgba(11, 23, 29, 0.82);
      --line: rgba(122, 150, 156, 0.18);
      --line-bright: rgba(71, 215, 196, 0.38);
      --text: #eff7f6;
      --muted: #88a2a7;
      --accent: #47d7c4;
      --warn: #f6954a;
      --danger: #ff8976;
      --shadow: 0 18px 50px rgba(0, 0, 0, 0.34);
    }
    * { box-sizing: border-box; }
    html, body {
      width: 100%;
      height: 100%;
      margin: 0;
      overflow: hidden;
      background:
        radial-gradient(circle at 8% 18%, rgba(71, 215, 196, 0.16), transparent 24%),
        radial-gradient(circle at 88% 10%, rgba(246, 149, 74, 0.16), transparent 20%),
        linear-gradient(150deg, #041015 0%, #091822 52%, #071219 100%);
      color: var(--text);
    }
    body::before {
      content: "";
      position: fixed;
      inset: 0;
      background-image:
        linear-gradient(rgba(130, 161, 170, 0.05) 1px, transparent 1px),
        linear-gradient(90deg, rgba(130, 161, 170, 0.05) 1px, transparent 1px);
      background-size: 30px 30px;
      pointer-events: none;
    }
    body.resizing { user-select: none; }
    #app { display: grid; grid-template-columns: 1fr 6px var(--sidebar-width, min(30vw, 360px)); width: 100vw; height: 100vh; }
    #map {
      position: relative;
      min-width: 0;
      min-height: 0;
      overflow: hidden;
      background:
        radial-gradient(circle at top, rgba(71, 215, 196, 0.08), transparent 28%),
        linear-gradient(180deg, rgba(5, 15, 18, 0.95), rgba(5, 15, 18, 0.84));
    }
    #map::before {
      content: "";
      position: absolute;
      inset: 0;
      background:
        linear-gradient(rgba(125, 156, 164, 0.05) 1px, transparent 1px),
        linear-gradient(90deg, rgba(125, 156, 164, 0.05) 1px, transparent 1px);
      background-size: 44px 44px;
      pointer-events: none;
    }
    #tiles { position: absolute; inset: 0; }
    .tile-img {
      position: absolute;
      width: 256px;
      height: 256px;
      image-rendering: auto;
      filter: saturate(0.35) brightness(0.45) contrast(1.15) hue-rotate(165deg);
      opacity: 0.76;
      mix-blend-mode: screen;
    }
    #overlay { position: absolute; inset: 0; }
    .topbar {
      position: absolute;
      left: 18px;
      top: 18px;
      display: grid;
      grid-template-columns: minmax(0, 1fr) auto auto auto;
      gap: 10px 10px;
      align-items: center;
      min-width: min(920px, calc(100vw - 42px));
      padding: 14px 16px;
      border: 1px solid rgba(122, 150, 156, 0.18);
      border-radius: 20px;
      background: rgba(7, 17, 22, 0.76);
      box-shadow: var(--shadow);
      backdrop-filter: blur(16px);
      z-index: 3;
    }
    .topbar strong { font-size: 16px; letter-spacing: 0.02em; }
    .topbar span { color: var(--muted); font-size: 12px; }
    .topbar-title { display: flex; gap: 8px; align-items: baseline; min-width: 0; }
    .topbar .metrics { grid-column: 1 / -1; margin: 0; }
    #map { grid-column: 1; grid-row: 1; }
    #splitter {
      grid-column: 2;
      grid-row: 1;
      background: linear-gradient(180deg, rgba(71, 215, 196, 0.12), rgba(246, 149, 74, 0.12));
      cursor: col-resize;
      position: relative;
      z-index: 5;
      touch-action: none;
    }
    #splitter:hover, #splitter.dragging { background: linear-gradient(180deg, rgba(71, 215, 196, 0.72), rgba(246, 149, 74, 0.72)); }
    aside {
      grid-column: 3;
      grid-row: 1;
      display: grid;
      grid-template-columns: 118px minmax(0, 1fr);
      min-width: 0;
      overflow: hidden;
      border-left: 1px solid rgba(122, 150, 156, 0.16);
      background: rgba(5, 14, 18, 0.9);
      backdrop-filter: blur(18px);
      position: relative;
      z-index: 4;
    }
    nav {
      padding: 18px 10px;
      border-right: 1px solid rgba(122, 150, 156, 0.12);
      background: linear-gradient(180deg, rgba(7, 16, 22, 0.96), rgba(8, 17, 21, 0.7));
    }
    nav::before {
      content: "FS";
      display: grid;
      place-items: center;
      width: 72px;
      height: 72px;
      margin: 0 auto 18px;
      border: 1px solid rgba(246, 149, 74, 0.35);
      border-radius: 22px;
      background: radial-gradient(circle at 30% 30%, rgba(246, 149, 74, 0.22), rgba(71, 215, 196, 0.12));
      color: #fff5e9;
      font-size: 28px;
      font-weight: 800;
      letter-spacing: 0.08em;
      box-shadow: inset 0 0 18px rgba(246, 149, 74, 0.08);
    }
    nav button {
      width: 96px;
      min-height: 64px;
      margin-bottom: 10px;
      padding: 10px 8px;
      border: 1px solid transparent;
      border-radius: 16px;
      background: transparent;
      color: var(--muted);
      font-size: 13px;
      font-weight: 700;
      letter-spacing: 0.04em;
      line-height: 1.2;
      cursor: pointer;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      transition: border-color .2s ease, background .2s ease, color .2s ease, transform .2s ease;
    }
    nav button.active {
      border-color: rgba(71, 215, 196, 0.32);
      background: linear-gradient(135deg, rgba(17, 40, 46, 0.96), rgba(12, 29, 35, 0.9));
      color: var(--text);
      box-shadow: inset 0 0 0 1px rgba(246, 149, 74, 0.2);
    }
    nav button:hover { transform: translateY(-1px); color: var(--text); }
    .lang-toggle, .logout {
      padding: 0 12px;
      min-height: 34px;
      border-radius: 12px;
      border: 1px solid rgba(122, 150, 156, 0.2);
      background: rgba(10, 21, 26, 0.92);
      color: var(--text);
      cursor: pointer;
    }
    .lang-toggle:hover, .logout:hover { border-color: rgba(71, 215, 196, 0.36); }
    #currentUser {
      display: inline-flex;
      align-items: center;
      padding: 0 10px;
      min-height: 34px;
      border: 1px solid rgba(122, 150, 156, 0.16);
      border-radius: 12px;
      background: rgba(10, 21, 26, 0.62);
      color: #dceaea;
      font-size: 12px;
    }
    section.panel { min-width: 0; padding: 18px; overflow: hidden; background: linear-gradient(180deg, rgba(5, 13, 17, 0.54), rgba(4, 11, 15, 0.32)); }
    .view { display: none; }
    .view.active { display: block; }
    .view.active:not(#view-nodes) { height: 100%; overflow: auto; }
    #view-nodes.active { display: flex; flex-direction: column; height: 100%; min-height: 0; gap: 10px; }
    .nodes-top { flex: 0 0 auto; min-height: 0; overflow: visible; }
    .nodes-top p { margin-bottom: 8px; }
    h1 { margin: 0 0 6px; font-size: 22px; letter-spacing: -0.03em; }
    p { margin: 0 0 14px; color: var(--muted); font-size: 14px; line-height: 1.6; }
    .metrics { display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 8px; }
    .metric, .card {
      border: 1px solid rgba(122, 150, 156, 0.16);
      border-radius: 18px;
      background: rgba(8, 18, 23, 0.84);
      box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.02);
    }
    .metric {
      display: inline-flex;
      align-items: baseline;
      gap: 6px;
      width: auto;
      min-width: 92px;
      padding: 10px 12px;
    }
    .metric span { display: inline; color: var(--muted); font-size: 11px; letter-spacing: 0.08em; text-transform: uppercase; }
    .metric strong { display: inline; margin-top: 0; font-size: 18px; }
    .list { border: 1px solid rgba(122, 150, 156, 0.16); border-radius: 22px; overflow: auto; background: linear-gradient(180deg, rgba(8, 18, 23, 0.95), rgba(6, 15, 20, 0.92)); box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.02); }
    #nodeList { flex: 1 1 auto; min-height: 0; padding: 12px; display: grid; gap: 12px; align-content: start; }
    .vehicle-group {
      border: 1px solid rgba(122, 150, 156, 0.12);
      border-radius: 18px;
      overflow: visible;
      background: rgba(9, 20, 26, 0.78);
    }
    .vehicle-group-head {
      display: grid;
      grid-template-columns: 20px 24px minmax(0, 1fr) auto;
      gap: 10px;
      align-items: center;
      padding: 12px 14px;
      border-bottom: 1px solid rgba(122, 150, 156, 0.12);
      background: linear-gradient(90deg, rgba(12, 27, 33, 0.96), rgba(9, 21, 26, 0.92));
      cursor: pointer;
    }
    .vehicle-group-head input { width: 16px; min-height: 16px; margin: 0; padding: 0; cursor: pointer; }
    .vehicle-group-title {
      min-width: 0;
      display: flex;
      flex-direction: column;
      gap: 4px;
    }
    .vehicle-group-title strong {
      font-size: 13px;
      color: var(--text);
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .vehicle-group-title span {
      color: var(--muted);
      font-size: 11px;
      letter-spacing: 0.08em;
      text-transform: uppercase;
    }
    .vehicle-group-count {
      color: #dbe7e8;
      font-size: 12px;
      font-weight: 700;
      padding: 6px 10px;
      border-radius: 999px;
      background: rgba(71, 215, 196, 0.08);
      border: 1px solid rgba(71, 215, 196, 0.16);
    }
    .vehicle-grid {
      display: grid;
      gap: 10px;
      padding: 12px;
    }
    .vehicle-card {
      display: grid;
      grid-template-columns: 22px minmax(0, 1fr);
      gap: 12px;
      padding: 14px;
      border: 1px solid rgba(122, 150, 156, 0.12);
      border-radius: 18px;
      background: linear-gradient(135deg, rgba(12, 27, 33, 0.92), rgba(8, 18, 23, 0.94));
      cursor: pointer;
      transition: border-color .2s ease, transform .2s ease, box-shadow .2s ease, background .2s ease;
    }
    .vehicle-card:hover {
      transform: translateY(-1px);
      border-color: rgba(71, 215, 196, 0.24);
      box-shadow: 0 12px 28px rgba(0, 0, 0, 0.22);
    }
    .vehicle-card.selected {
      border-color: rgba(71, 215, 196, 0.34);
      background: linear-gradient(135deg, rgba(17, 39, 45, 0.98), rgba(23, 27, 22, 0.96));
      box-shadow: inset 0 0 0 1px rgba(246, 149, 74, 0.18);
    }
    .vehicle-check {
      display: flex;
      align-items: flex-start;
      justify-content: center;
      padding-top: 2px;
    }
    .vehicle-check input { width: 16px; min-height: 16px; margin: 0; padding: 0; cursor: pointer; }
    .vehicle-main {
      min-width: 0;
      display: grid;
      gap: 10px;
    }
    .vehicle-top {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: 12px;
    }
    .vehicle-title {
      min-width: 0;
      display: flex;
      flex-direction: column;
      gap: 4px;
    }
    .vehicle-title strong {
      font-size: 15px;
      line-height: 1.2;
      color: var(--text);
      overflow-wrap: anywhere;
    }
    .vehicle-title span {
      color: var(--muted);
      font-size: 12px;
      line-height: 1.4;
      overflow-wrap: anywhere;
    }
    .vehicle-badges {
      display: flex;
      flex-wrap: wrap;
      justify-content: flex-end;
      gap: 6px;
    }
    .vehicle-badge {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 5px 9px;
      border-radius: 999px;
      border: 1px solid rgba(122, 150, 156, 0.16);
      background: rgba(8, 18, 23, 0.86);
      color: var(--text);
      font-size: 11px;
      font-weight: 700;
      letter-spacing: 0.04em;
      white-space: nowrap;
    }
    .vehicle-badge::before {
      content: "";
      width: 7px;
      height: 7px;
      border-radius: 999px;
      background: #899ba1;
      box-shadow: 0 0 0 3px rgba(137, 155, 161, 0.12);
    }
    .vehicle-badge.online::before { background: var(--accent); box-shadow: 0 0 0 3px rgba(71, 215, 196, 0.14); }
    .vehicle-badge.offline::before { background: #899ba1; }
    .vehicle-badge.task::before { background: var(--warn); box-shadow: 0 0 0 3px rgba(246, 149, 74, 0.14); }
    .vehicle-badge.error::before { background: var(--danger); box-shadow: 0 0 0 3px rgba(255, 137, 118, 0.14); }
    .vehicle-meta-grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 8px;
    }
    .vehicle-meta {
      min-width: 0;
      padding: 10px 11px;
      border-radius: 14px;
      border: 1px solid rgba(122, 150, 156, 0.1);
      background: rgba(7, 16, 21, 0.72);
    }
    .vehicle-meta label {
      display: block;
      margin: 0 0 5px;
      color: var(--muted);
      font-size: 10px;
      letter-spacing: 0.1em;
      text-transform: uppercase;
    }
    .vehicle-meta strong {
      display: block;
      color: #edf7f7;
      font-size: 12px;
      line-height: 1.45;
      overflow-wrap: anywhere;
    }
    .selection-tools { display: grid; grid-template-columns: minmax(92px, 1fr) 60px 72px minmax(82px, .75fr) minmax(82px, .75fr) auto; gap: 8px; margin: 0; align-items: center; }
    .selection-count { align-self: center; color: var(--muted); font-size: 12px; text-align: right; }
    .dot { width: 9px; height: 9px; border-radius: 50%; background: #738991; box-shadow: 0 0 0 4px rgba(115, 137, 145, 0.12); }
    .dot.online { background: var(--accent); box-shadow: 0 0 0 4px rgba(71, 215, 196, 0.18); }
    .muted { color: var(--muted); }
    .controls { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; margin-bottom: 14px; }
    .control-stack { display: grid; gap: 14px; }
    .focus-card {
      margin: 0 0 14px;
      padding: 14px 16px;
      border: 1px solid rgba(122, 150, 156, 0.16);
      border-radius: 18px;
      background: linear-gradient(135deg, rgba(10, 24, 30, 0.95), rgba(8, 18, 23, 0.88));
      box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.02);
    }
    .focus-top {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      margin-bottom: 10px;
    }
    .focus-title {
      display: flex;
      flex-direction: column;
      gap: 4px;
      min-width: 0;
    }
    .focus-title span {
      color: var(--muted);
      font-size: 11px;
      letter-spacing: 0.1em;
      text-transform: uppercase;
    }
    .focus-title strong {
      font-size: 18px;
      line-height: 1.2;
      overflow-wrap: anywhere;
    }
    .status-chip {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 6px 10px;
      border-radius: 999px;
      border: 1px solid rgba(122, 150, 156, 0.18);
      background: rgba(8, 18, 23, 0.84);
      color: var(--text);
      font-size: 11px;
      font-weight: 700;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      white-space: nowrap;
    }
    .status-chip::before {
      content: "";
      width: 8px;
      height: 8px;
      border-radius: 999px;
      background: #84969c;
      box-shadow: 0 0 0 4px rgba(132, 150, 156, 0.12);
    }
    .status-chip.online::before { background: var(--accent); box-shadow: 0 0 0 4px rgba(71, 215, 196, 0.16); }
    .status-chip.offline::before { background: #84969c; }
    .status-chip.task::before { background: var(--warn); box-shadow: 0 0 0 4px rgba(246, 149, 74, 0.14); }
    .status-chip.error::before { background: var(--danger); box-shadow: 0 0 0 4px rgba(255, 137, 118, 0.14); }
    .focus-meta {
      color: #d7e7e8;
      font-size: 13px;
      line-height: 1.65;
    }
    .remote-pad {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 10px;
      max-width: 320px;
      margin: 8px auto 0;
    }
    .remote-pad button.action {
      min-height: 78px;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 6px;
      border-radius: 20px;
      background: linear-gradient(180deg, rgba(10, 24, 29, 0.96), rgba(8, 18, 23, 0.92));
      font-weight: 700;
      letter-spacing: 0.04em;
    }
    .remote-pad button.action::before {
      font-size: 20px;
      line-height: 1;
      color: var(--accent);
    }
    .remote-pad button[data-control="forward"]::before { content: "↑"; }
    .remote-pad button[data-control="reverse"]::before { content: "↓"; }
    .remote-pad button[data-control="left"]::before { content: "←"; }
    .remote-pad button[data-control="right"]::before { content: "→"; }
    .remote-pad button[data-control="stop"]::before { content: "■"; color: #ffd9bf; }
    .remote-pad button[data-control="stop"] {
      border-color: rgba(246, 149, 74, 0.24);
      background: linear-gradient(180deg, rgba(50, 23, 16, 0.96), rgba(29, 15, 12, 0.92));
    }
    .mode-toggle button.action { min-height: 46px; }
    .mission-actions {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 10px;
      margin: 14px 0;
    }
    .mission-summary {
      display: grid;
      gap: 10px;
      margin-bottom: 14px;
    }
    .summary-tile {
      padding: 12px 14px;
      border: 1px solid rgba(122, 150, 156, 0.16);
      border-radius: 16px;
      background: rgba(8, 18, 23, 0.84);
    }
    .summary-tile span {
      display: block;
      margin-bottom: 6px;
      color: var(--muted);
      font-size: 11px;
      letter-spacing: 0.08em;
      text-transform: uppercase;
    }
    .summary-tile strong {
      display: block;
      font-size: 14px;
      line-height: 1.6;
      color: var(--text);
      overflow-wrap: anywhere;
    }
    .action-primary {
      background: linear-gradient(135deg, rgba(246, 149, 74, 0.98), rgba(255, 186, 116, 0.96)) !important;
      color: #10191d !important;
      border-color: rgba(255, 205, 155, 0.42) !important;
      font-weight: 800;
    }
    button.action {
      min-height: 40px;
      border: 1px solid rgba(122, 150, 156, 0.18);
      border-radius: 12px;
      background: rgba(10, 21, 26, 0.92);
      color: var(--text);
      cursor: pointer;
      font-size: 14px;
      transition: transform .2s ease, border-color .2s ease, background .2s ease;
    }
    button.action:hover {
      border-color: rgba(71, 215, 196, 0.36);
      background: rgba(13, 27, 32, 0.96);
      transform: translateY(-1px);
    }
    input, select, textarea {
      width: 100%;
      min-height: 38px;
      border: 1px solid rgba(122, 150, 156, 0.18);
      border-radius: 12px;
      padding: 8px 10px;
      background: rgba(9, 19, 24, 0.92);
      color: var(--text);
      font: inherit;
    }
    label { display: block; margin: 10px 0 5px; color: #d3e1e0; font-size: 12px; letter-spacing: 0.08em; text-transform: uppercase; }
    .selected-card {
      padding: 12px;
      margin: 0 0 10px;
      background: linear-gradient(135deg, rgba(13, 28, 33, 0.95), rgba(7, 17, 22, 0.95));
    }
    .selected-card strong, .selected-card .muted { min-width: 0; overflow-wrap: anywhere; }
    .vehicle-popup {
      position: absolute;
      min-width: 176px;
      max-width: 220px;
      padding: 12px 14px;
      border: 1px solid rgba(71, 215, 196, 0.22);
      border-radius: 14px;
      background: rgba(5, 14, 18, 0.92);
      box-shadow: 0 14px 40px rgba(0, 0, 0, 0.32);
      backdrop-filter: blur(10px);
      pointer-events: none;
      transform: translate(-50%, calc(-100% - 18px));
      opacity: 0;
      transition: opacity 140ms ease;
    }
    .vehicle-popup.visible { opacity: 1; }
    .vehicle-popup::after {
      content: "";
      position: absolute;
      left: 50%;
      bottom: -7px;
      width: 14px;
      height: 14px;
      background: rgba(5, 14, 18, 0.92);
      border-right: 1px solid rgba(71, 215, 196, 0.22);
      border-bottom: 1px solid rgba(71, 215, 196, 0.22);
      transform: translateX(-50%) rotate(45deg);
    }
    .vehicle-popup h3 {
      margin: 0 0 8px;
      font-size: 13px;
      letter-spacing: 0.02em;
    }
    .vehicle-popup .popup-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      margin-top: 6px;
      color: #d9e7e8;
      font-size: 12px;
    }
    .vehicle-popup .popup-tag {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      padding: 4px 10px;
      border-radius: 999px;
      font-weight: 700;
      letter-spacing: 0.04em;
      background: rgba(13, 31, 38, 0.95);
    }
    .vehicle-popup .popup-icon {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 18px;
      height: 18px;
      border-radius: 999px;
      font-size: 11px;
      line-height: 1;
      background: rgba(255,255,255,0.08);
    }
    .popup-online { color: #47d7c4; }
    .popup-offline { color: #9aa6b6; }
    .popup-tasking { color: #f6954a; }
    .popup-abnormal { color: #ff7b7b; }
    .eyebrow {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      margin-bottom: 10px;
      padding: 6px 12px;
      border: 1px solid rgba(71, 215, 196, 0.2);
      border-radius: 999px;
      color: var(--accent);
      font-size: 11px;
      letter-spacing: 0.12em;
      text-transform: uppercase;
      background: rgba(9, 20, 26, 0.88);
    }
    .remote-hint {
      margin-top: 10px;
      color: var(--muted);
      font-size: 12px;
      line-height: 1.5;
    }
    @media (max-width: 640px) {
      .selection-tools { grid-template-columns: repeat(2, minmax(0, 1fr)); }
      .selection-count { grid-column: 1 / -1; text-align: left; }
      .vehicle-meta-grid { grid-template-columns: 1fr; }
      .vehicle-top { flex-direction: column; }
      .vehicle-badges { justify-content: flex-start; }
    }
    @media (max-width: 900px) {
      #app { grid-template-columns: 1fr; grid-template-rows: var(--map-height, 58vh) 6px minmax(0, 1fr); }
      #map { grid-column: 1; grid-row: 1; }
      #splitter { grid-column: 1; grid-row: 2; cursor: row-resize; }
      aside { grid-column: 1; grid-row: 3; grid-template-columns: 112px minmax(0, 1fr); border-left: 0; border-top: 1px solid rgba(122, 150, 156, 0.16); }
      .topbar { min-width: 0; right: 18px; }
    }
  </style>
</head>
<body>
  <div id="app">
    <aside>
      <nav>
        <button class="active" data-view="nodes">Assets</button>
        <button data-view="remote">Remote</button>
        <button data-view="tasks">Navigate</button>
      </nav>
      <section class="panel">
        <div id="view-nodes" class="view active">
          <div class="nodes-top">
          <div class="eyebrow">Fleet Overview</div>
          <h1>Security-Aware Asset Control</h1><p>Track each cleaning vehicle, verify operational health, and stage dispatch actions from a single monitoring surface.</p>
          <div class="card selected-card"><strong id="selVin">None</strong><div id="selInfo" class="muted"></div></div>
          <div class="selection-tools"><select id="softwareVersion" aria-label="Software version"></select><button class="action" id="sendOta">OTA</button><button class="action" id="activateRtk">RTK</button><button class="action" id="powerOn">Power On</button><button class="action" id="powerOff">Power Off</button><span class="selection-count" id="selectedCount">0 selected</span></div>
          </div>
          <div id="nodeList" class="list"></div>
        </div>
        <div id="view-remote" class="view">
          <div class="eyebrow">Command Layer</div>
          <h1 id="remoteTitle">Protected Dispatch Console</h1><p id="remoteDesc">Switch a selected vehicle between autonomous and manual control, then publish road-following remote commands over the Sunway MQTT command channel.</p>
          <div class="focus-card">
            <div class="focus-top">
              <div class="focus-title"><span>Selected Vehicle</span><strong id="remoteVehicleId">--</strong></div>
              <div id="remoteVehicleState" class="status-chip offline">Offline</div>
            </div>
            <div id="remoteVehicleMeta" class="focus-meta">Choose a vehicle from the map or asset list to enable road-following remote control.</div>
          </div>
          <div class="control-stack">
          <div class="controls mode-toggle"><button class="action" id="modeAuto">Auto Drive</button><button class="action" id="modeManual">Manual</button></div>
          <div class="remote-pad"><span></span><button class="action" data-control="forward">Forward</button><span></span><button class="action" data-control="left">Left</button><button class="action" data-control="stop">Stop</button><button class="action" data-control="right">Right</button><span></span><button class="action" data-control="reverse">Reverse</button><span></span></div>
          <p class="remote-hint" id="remoteHint">Road-following remote: Forward and Reverse move along the mapped road network, while Left and Right choose the next branch at a junction.</p>
          <p id="remoteStatus"></p>
          </div>
        </div>
        <div id="view-tasks" class="view">
          <div class="eyebrow">Navigation Mission</div>
          <h1 id="tasksTitle">Dispatch Missions</h1><p id="tasksDesc">Create and review mission payloads before they are published to the selected vehicle.</p>
          <div class="focus-card">
            <div class="focus-top">
              <div class="focus-title"><span>Mission Vehicle</span><strong id="missionVehicleId">--</strong></div>
              <div id="missionVehicleState" class="status-chip offline">Offline</div>
            </div>
            <div id="missionVehicleMeta" class="focus-meta">Select a vehicle, click a destination on the road network, then send a navigation mission.</div>
          </div>
          <label>Vehicle ID</label><select id="taskVehicle"></select>
          <div class="mission-actions"><button class="action" id="pickDestination">Pick Destination On Map</button><button class="action" id="clearRoutePlan">Clear Route</button></div>
          <div class="mission-summary">
            <div class="summary-tile"><span>Route Guidance</span><strong id="taskPlannerHint">Select a vehicle, enable destination picking, then click a point on the campus road network.</strong></div>
            <div class="summary-tile"><span>Selected Destination</span><strong id="taskPlannerSelection">No destination selected.</strong></div>
          </div>
          <button class="action action-primary" id="createTask">Send Navigation Mission</button>
          <p id="taskStatus" class="muted"></p>
        </div>
      </section>
    </aside>
    <div id="splitter" title="Drag to resize"></div>
    <main id="map">
      <div id="tiles"></div>
      <canvas id="overlay"></canvas>
      <div id="vehiclePopup" class="vehicle-popup" aria-live="polite"></div>
      <div class="topbar"><div class="topbar-title"><strong>Sunway University ACVMS</strong><span id="mapStatus">Autonomous Cleaning Vehicle Monitoring System</span></div><span id="currentUser"></span><button class="lang-toggle" id="langToggle">EN</button><button class="logout" id="logoutButton">Logout</button><div class="metrics" id="fleetMetrics"><div class="metric"><span>Vehicles</span><strong id="mTotal">0</strong></div><div class="metric"><span>Live</span><strong id="mOnline">0</strong></div><div class="metric"><span>Missions</span><strong id="mTasks">0</strong></div></div></div>
    </main>
  </div>
  <script>
    const tiles = document.getElementById("tiles");
    const canvas = document.getElementById("overlay");
    const ctx = canvas.getContext("2d");
    const vehiclePopup = document.getElementById("vehiclePopup");
    const state = {
      nodes: [],
      selected: null,
      selectedNodes: new Set(),
      collapsedCompanies: new Set(),
      lastSelectedNode: null,
      softwareVersions: [],
      center: { lat: 3.0672267, lon: 101.603841 },
      dragging: null,
      osmNodes: new Map(),
      routingGraph: new Map(),
      routingNodeIds: [],
      roads: [],
      polygons: [],
      roadSegments: [],
      pois: [],
      bounds: null,
      view: { x: 0, y: 0, scale: 1 },
      taskPickMode: false,
      plannedRoute: null,
      plannedDestination: null,
      popupNodeId: null
    };
    const colors = ["#2374ab", "#1f8f5f", "#c27c1a", "#a94442", "#7c5cc4", "#168c86", "#bf5b17"];
    const poiCategories = {
      food: { label: "Food", color: "#f6954a", icon: "●", keys: ["restaurant","cafe","fast_food","food_court","pub","bar","ice_cream","bakery"] },
      shop: { label: "Shop", color: "#47a0d7", icon: "■", keys: ["convenience","supermarket","clothes","department_store","mall","hairdresser","chemist","electronics","gift","books","mobile_phone","car_repair"] },
      transport: { label: "Transport", color: "#47d7c4", icon: "▲", keys: ["bus_stop","bus_station","taxi","parking","parking_entrance","bicycle_parking","ferry_terminal"] },
      tourism: { label: "Attraction", color: "#c47cd4", icon: "★", keys: ["attraction","hotel","hostel","museum","viewpoint","theme_park","zoo","artwork"] },
      service: { label: "Service", color: "#d4c47c", icon: "◆", keys: ["bank","atm","place_of_worship","school","university","college","library","hospital","clinic","pharmacy","police","post_office","toilets"] },
      other: { label: "POI", color: "#8899a6", icon: "○", keys: [] }
    };
    function classifyPoi(tags) {
      if (tags.amenity) {
        for (const cat of [poiCategories.food, poiCategories.transport, poiCategories.service]) {
          if (cat.keys.includes(tags.amenity)) return cat;
        }
      }
      if (tags.shop) {
        if (poiCategories.shop.keys.includes(tags.shop)) return poiCategories.shop;
      }
      if (tags.tourism) {
        if (poiCategories.tourism.keys.includes(tags.tourism)) return poiCategories.tourism;
      }
      if (tags.leisure) {
        if (["pitch","swimming_pool","park","playground","sports_centre","fitness_centre"].includes(tags.leisure)) return poiCategories.tourism;
      }
      if (tags.public_transport) return poiCategories.transport;
      if (tags.highway === "bus_stop") return poiCategories.transport;
      if (tags.railway === "station") return poiCategories.transport;
      return poiCategories.other;
    }
    const api = (path, options={}) => fetch(path, options).then(r => { if (r.status === 401) location.href="/login"; return r.json(); });
    const i18n = {
      zh: {
        toggle: "EN",
        mapStatus: "Sunway大学自动清扫车监控系统",
        nav: ["车辆", "遥控", "导航"],
        nodesTitle: "Sunway车队总览",
        nodesDesc: "统一查看 Sunway University 自动清扫车的在线状态、地图位置与关键健康信息，并从这里发起隔离环境中的操作。",
        total: "车辆",
        online: "在线",
        task: "任务",
        powerOn: "开机",
        powerOff: "关机",
        remoteTitle: "受保护调度台",
        remoteDesc: "选择目标清扫车后切换自动/手动模式，并通过 Sunway MQTT 命令链路下发沿地图道路行驶的遥控指令。",
        auto: "自动驾驶",
        manual: "手动接管",
        left: "左转",
        stop: "停止",
        forward: "前进",
        right: "右转",
        reverse: "后退",
        remoteHint: "道路遥控：前进和后退会沿地图道路移动，左转和右转会在路口选择下一个分支。",
        tasksTitle: "导航任务",
        tasksDesc: "为 Sunway University 校园清扫车直接选择目标点并下发导航任务。",
        createTask: "发送导航任务",
        taskHint: "选择车辆后，点击“地图选点”，再在校园道路上点一个目标位置。",
        taskNoDestination: "尚未选择目标点。",
        logout: "Logout",
        none: "未选择"
      },
      en: {
        toggle: "中文",
        mapStatus: "Sunway University Autonomous Cleaning Vehicle Monitoring System",
        nav: ["Vehicles", "Remote", "Navigate"],
        nodesTitle: "Sunway Fleet Overview",
        nodesDesc: "Track online state, location, and health signals for each autonomous cleaning vehicle in the isolated Sunway University demo workspace.",
        total: "Vehicles",
        online: "Live",
        task: "Missions",
        powerOn: "Power On",
        powerOff: "Power Off",
        remoteTitle: "Protected Dispatch Console",
        remoteDesc: "Switch the selected vehicle between autonomous and manual control and publish road-following remote commands over MQTT.",
        auto: "Auto Drive",
        manual: "Manual",
        left: "Left",
        stop: "Stop",
        forward: "Forward",
        right: "Right",
        reverse: "Reverse",
        remoteHint: "Road-following remote: Forward and Reverse move along the mapped road network, while Left and Right choose the next branch at a junction.",
        tasksTitle: "Navigation Mission",
        tasksDesc: "Pick a destination on the Sunway road network and publish a direct navigation mission.",
        createTask: "Send Navigation Mission",
        taskHint: "Select a vehicle, enable destination picking, then click a destination on the campus road network.",
        taskNoDestination: "No destination selected.",
        logout: "Logout",
        none: "None"
      }
    };
    let lang = localStorage.getItem("brainstorm_lang") || "zh";
    function applyLang() {
      const t = i18n[lang];
      document.documentElement.lang = lang === "zh" ? "zh-CN" : "en";
      document.getElementById("langToggle").textContent = t.toggle;
      document.getElementById("mapStatus").textContent = t.mapStatus;
      document.querySelectorAll("nav button").forEach((button, index) => button.textContent = t.nav[index]);
      document.querySelector("#view-nodes h1").textContent = t.nodesTitle;
      document.querySelector("#view-nodes p").textContent = t.nodesDesc;
      document.querySelectorAll("#fleetMetrics .metric span")[0].textContent = t.total;
      document.querySelectorAll("#fleetMetrics .metric span")[1].textContent = t.online;
      document.querySelectorAll("#fleetMetrics .metric span")[2].textContent = t.task;
      document.getElementById("powerOn").textContent = t.powerOn;
      document.getElementById("powerOff").textContent = t.powerOff;
      document.getElementById("remoteTitle").textContent = t.remoteTitle;
      document.getElementById("remoteDesc").textContent = t.remoteDesc;
      document.getElementById("modeAuto").textContent = t.auto;
      document.getElementById("modeManual").textContent = t.manual;
      document.querySelector('[data-control="left"]').textContent = t.left;
      document.querySelector('[data-control="forward"]').textContent = t.forward;
      document.querySelector('[data-control="stop"]').textContent = t.stop;
      document.querySelector('[data-control="right"]').textContent = t.right;
      document.querySelector('[data-control="reverse"]').textContent = t.reverse;
      document.getElementById("remoteHint").textContent = t.remoteHint;
      document.getElementById("tasksTitle").textContent = t.tasksTitle;
      document.getElementById("tasksDesc").textContent = t.tasksDesc;
      document.getElementById("createTask").textContent = t.createTask;
      document.getElementById("logoutButton").textContent = t.logout;
      if (!state.plannedDestination) document.getElementById("taskPlannerSelection").textContent = t.taskNoDestination;
      if (!state.taskPickMode && document.getElementById("taskPlannerHint").dataset.locked !== "1") {
        document.getElementById("taskPlannerHint").textContent = t.taskHint;
      }
      if (!state.selected) document.getElementById("selVin").textContent = t.none;
    }
    document.getElementById("langToggle").onclick = () => {
      lang = lang === "zh" ? "en" : "zh";
      localStorage.setItem("brainstorm_lang", lang);
      applyLang();
    };
    const app = document.getElementById("app");
    const splitter = document.getElementById("splitter");
    const savedSidebarWidth = Number(localStorage.getItem("brainstorm_sidebar_width"));
    const savedMapHeight = Number(localStorage.getItem("brainstorm_map_height"));
    const minSidebarWidth = 112;
    const maxSidebarWidth = () => Math.max(minSidebarWidth, window.innerWidth - 160);
    const initialSidebarWidth = clamp(savedSidebarWidth || Math.min(340, window.innerWidth * 0.3), minSidebarWidth, maxSidebarWidth());
    app.style.setProperty("--sidebar-width", initialSidebarWidth + "px");
    if (savedMapHeight > 0) app.style.setProperty("--map-height", savedMapHeight + "px");
    function clamp(value, min, max) { return Math.max(min, Math.min(max, value)); }
    function setPanelSize(event) {
      if (window.innerWidth <= 900) {
        const height = clamp(event.clientY, 240, window.innerHeight - 220);
        app.style.setProperty("--map-height", height + "px");
        localStorage.setItem("brainstorm_map_height", String(Math.round(height)));
      } else {
        const width = clamp(window.innerWidth - event.clientX, minSidebarWidth, maxSidebarWidth());
        app.style.setProperty("--sidebar-width", width + "px");
        localStorage.setItem("brainstorm_sidebar_width", String(Math.round(width)));
      }
      resize();
    }
    splitter.addEventListener("pointerdown", (event) => {
      event.preventDefault();
      splitter.setPointerCapture(event.pointerId);
      splitter.classList.add("dragging");
      document.body.classList.add("resizing");
      setPanelSize(event);
    });
    splitter.addEventListener("pointermove", (event) => {
      if (!splitter.classList.contains("dragging")) return;
      setPanelSize(event);
    });
    function stopSplitterDrag(event) {
      if (event && splitter.hasPointerCapture(event.pointerId)) splitter.releasePointerCapture(event.pointerId);
      splitter.classList.remove("dragging");
      document.body.classList.remove("resizing");
      resize();
    }
    splitter.addEventListener("pointerup", stopSplitterDrag);
    splitter.addEventListener("pointercancel", stopSplitterDrag);
    function setView(name) { document.querySelectorAll("nav button").forEach(b => b.classList.toggle("active", b.dataset.view === name)); document.querySelectorAll(".view").forEach(v => v.classList.toggle("active", v.id === "view-" + name)); }
    document.querySelectorAll("nav button").forEach(b => b.onclick = () => setView(b.dataset.view));
    function parseMap(osmText) {
      const doc = new DOMParser().parseFromString(osmText, "application/xml");
      const boundsEl = doc.querySelector("bounds");
      if (!boundsEl) return;
      state.bounds = {
        minLat: Number(boundsEl.getAttribute("minlat")),
        minLon: Number(boundsEl.getAttribute("minlon")),
        maxLat: Number(boundsEl.getAttribute("maxlat")),
        maxLon: Number(boundsEl.getAttribute("maxlon"))
      };
      state.osmNodes = new Map();
      state.routingGraph = new Map();
      state.routingNodeIds = [];
      state.roads = [];
      state.polygons = [];
      state.pois = [];
      doc.querySelectorAll("node").forEach((node) => {
        const id = node.getAttribute("id");
        const lat = Number(node.getAttribute("lat"));
        const lon = Number(node.getAttribute("lon"));
        state.osmNodes.set(id, { lat, lon });
        const tags = {};
        node.querySelectorAll("tag").forEach((tag) => {
          tags[tag.getAttribute("k")] = tag.getAttribute("v");
        });
        if (Object.keys(tags).length > 0) {
          const category = classifyPoi(tags);
          const name = tags.name || tags["name:en"] || tags["name:zh"] || "";
          state.pois.push({ id, lat, lon, tags, category, name });
        }
      });
      doc.querySelectorAll("way").forEach((way) => {
        const tags = {};
        way.querySelectorAll("tag").forEach((tag) => {
          tags[tag.getAttribute("k")] = tag.getAttribute("v");
        });
        const refs = Array.from(way.querySelectorAll("nd")).map((nd) => nd.getAttribute("ref"));
        const points = refs.map((ref) => state.osmNodes.get(ref)).filter(Boolean);
        if (points.length < 2) return;
        if (tags.highway) {
          state.roads.push({ points, tags });
          for (let index = 1; index < refs.length; index += 1) {
            addRoutingEdge(refs[index - 1], refs[index]);
          }
        }
        if (points[0] === points[points.length - 1] || tags.building || tags.landuse || tags.amenity) {
          state.polygons.push({ points, tags });
        }
        const name = tags.name || tags["name:en"] || tags["name:zh"] || "";
        if (name && (tags.building || tags.amenity || tags.tourism || tags.leisure || tags.shop || tags.highway === "bus_stop")) {
          const center = centroid(points);
          state.pois.push({ id: way.getAttribute("id"), lat: center.lat, lon: center.lon, tags, category: classifyPoi(tags), name });
        }
      });
      buildRoadSegments();
      fitMap();
    }
    function centroid(points) {
      const sum = points.reduce((acc, point) => ({ lat: acc.lat + point.lat, lon: acc.lon + point.lon }), { lat: 0, lon: 0 });
      return { lat: sum.lat / points.length, lon: sum.lon / points.length };
    }
    function addRoutingEdge(fromId, toId) {
      const from = state.osmNodes.get(fromId);
      const to = state.osmNodes.get(toId);
      if (!from || !to) return;
      const distance = geoDistanceMeters(from, to);
      if (distance < 0.5) return;
      if (!state.routingGraph.has(fromId)) state.routingGraph.set(fromId, []);
      if (!state.routingGraph.has(toId)) state.routingGraph.set(toId, []);
      state.routingGraph.get(fromId).push({ to: toId, distance });
      state.routingGraph.get(toId).push({ to: fromId, distance });
      if (!state.routingNodeIds.includes(fromId)) state.routingNodeIds.push(fromId);
      if (!state.routingNodeIds.includes(toId)) state.routingNodeIds.push(toId);
    }
    function buildRoadSegments() {
      let total = 0;
      state.roadSegments = [];
      state.roads.forEach((road) => {
        for (let index = 1; index < road.points.length; index += 1) {
          const a = geoToWorld(road.points[index - 1].lat, road.points[index - 1].lon);
          const b = geoToWorld(road.points[index].lat, road.points[index].lon);
          const length = Math.hypot(b.x - a.x, b.y - a.y);
          if (length < 1) continue;
          total += length;
          state.roadSegments.push({ a, b, length, total });
        }
      });
    }
    function geoDistanceMeters(a, b) {
      const dx = geoToWorld(a.lat, a.lon).x - geoToWorld(b.lat, b.lon).x;
      const dy = geoToWorld(a.lat, a.lon).y - geoToWorld(b.lat, b.lon).y;
      return Math.hypot(dx, dy);
    }
    function geoToWorld(lat, lon) {
      if (!state.bounds) return { x: 0, y: 0 };
      const originLat = (state.bounds.minLat + state.bounds.maxLat) / 2;
      const originLon = (state.bounds.minLon + state.bounds.maxLon) / 2;
      const metersLat = 111320;
      const metersLon = Math.cos(originLat * Math.PI / 180) * metersLat;
      return { x: (lon - originLon) * metersLon, y: (lat - originLat) * metersLat };
    }
    function worldToGeo(x, y) {
      if (!state.bounds) return { lat: state.center.lat, lon: state.center.lon };
      const originLat = (state.bounds.minLat + state.bounds.maxLat) / 2;
      const originLon = (state.bounds.minLon + state.bounds.maxLon) / 2;
      const metersLat = 111320;
      const metersLon = Math.cos(originLat * Math.PI / 180) * metersLat;
      return { lat: originLat + y / metersLat, lon: originLon + x / metersLon };
    }
    function worldToScreen(point) {
      return {
        x: canvas.width / devicePixelRatio / 2 + (point.x - state.view.x) * state.view.scale,
        y: canvas.height / devicePixelRatio / 2 - (point.y - state.view.y) * state.view.scale
      };
    }
    function screenToWorld(x, y) {
      return {
        x: state.view.x + (x - canvas.width / devicePixelRatio / 2) / state.view.scale,
        y: state.view.y - (y - canvas.height / devicePixelRatio / 2) / state.view.scale
      };
    }
    function fitMap() {
      if (!state.bounds) return;
      const min = geoToWorld(state.bounds.minLat, state.bounds.minLon);
      const max = geoToWorld(state.bounds.maxLat, state.bounds.maxLon);
      const width = Math.max(1, canvas.width / devicePixelRatio);
      const height = Math.max(1, canvas.height / devicePixelRatio);
      const pad = 72;
      state.view.x = (min.x + max.x) / 2;
      state.view.y = (min.y + max.y) / 2;
      state.view.scale = Math.max(0.05, Math.min((width - pad * 2) / Math.max(1, Math.abs(max.x - min.x)), (height - pad * 2) / Math.max(1, Math.abs(max.y - min.y))));
    }
    function hashString(value) {
      let hash = 2166136261;
      for (let index = 0; index < value.length; index += 1) {
        hash ^= value.charCodeAt(index);
        hash = Math.imul(hash, 16777619);
      }
      return hash >>> 0;
    }
    function fallbackPosition(nodeId) {
      const total = state.roadSegments.length ? state.roadSegments[state.roadSegments.length - 1].total : 1;
      const target = (hashString(nodeId) / 4294967295) * total;
      const seg = state.roadSegments.find((item) => item.total >= target) || state.roadSegments[0];
      if (!seg) return null;
      const before = seg.total - seg.length;
      const t = Math.max(0, Math.min(1, (target - before) / seg.length));
      return {
        x: seg.a.x + (seg.b.x - seg.a.x) * t,
        y: seg.a.y + (seg.b.y - seg.a.y) * t,
        heading: Math.atan2(seg.b.y - seg.a.y, seg.b.x - seg.a.x)
      };
    }
    function poseOnMap(pose) {
      return !!(pose && state.bounds && pose.lat >= state.bounds.minLat && pose.lat <= state.bounds.maxLat && pose.lon >= state.bounds.minLon && pose.lon <= state.bounds.maxLon);
    }
    function vehicleWorldPose(node, index) {
      const pose = node.telemetry && node.telemetry.pose;
      if (poseOnMap(pose)) {
        const world = geoToWorld(pose.lat, pose.lon);
        return { x: world.x, y: world.y, heading: ((pose.heading_deg || 0) - 90) * Math.PI / 180 };
      }
      const fallback = fallbackPosition(node.node_id || String(index));
      if (!fallback) return null;
      return fallback;
    }
    function selectedVehiclePose() {
      const node = state.nodes.find((item) => item.node_id === taskVehicleId()) || state.nodes.find((item) => item.node_id === state.selected) || state.nodes[0];
      const pose = node && node.telemetry && node.telemetry.pose;
      if (poseOnMap(pose)) return { lat: pose.lat, lon: pose.lon };
      const fallback = node ? fallbackPosition(node.node_id) : null;
      return fallback ? worldToGeo(fallback.x, fallback.y) : null;
    }
    function nearestRoutingNodeId(geoPoint) {
      if (!geoPoint || !state.routingNodeIds.length) return null;
      let bestId = null;
      let bestDistance = Infinity;
      for (const nodeId of state.routingNodeIds) {
        const node = state.osmNodes.get(nodeId);
        if (!node) continue;
        const distance = geoDistanceMeters(geoPoint, node);
        if (distance < bestDistance) {
          bestDistance = distance;
          bestId = nodeId;
        }
      }
      return bestId;
    }
    function shortestRouteNodeIds(startId, goalId) {
      if (!startId || !goalId) return [];
      if (startId === goalId) return [startId];
      const distances = new Map([[startId, 0]]);
      const previous = new Map();
      const queue = [{ id: startId, distance: 0 }];
      const visited = new Set();
      while (queue.length) {
        queue.sort((a, b) => a.distance - b.distance);
        const current = queue.shift();
        if (!current || visited.has(current.id)) continue;
        visited.add(current.id);
        if (current.id === goalId) break;
        const edges = state.routingGraph.get(current.id) || [];
        for (const edge of edges) {
          const nextDistance = current.distance + edge.distance;
          if (nextDistance >= (distances.get(edge.to) || Infinity)) continue;
          distances.set(edge.to, nextDistance);
          previous.set(edge.to, current.id);
          queue.push({ id: edge.to, distance: nextDistance });
        }
      }
      if (!previous.has(goalId)) return [];
      const path = [goalId];
      let cursor = goalId;
      while (cursor !== startId) {
        cursor = previous.get(cursor);
        if (!cursor) return [];
        path.push(cursor);
      }
      return path.reverse();
    }
    function planRouteToDestination(destination) {
      const sourcePose = selectedVehiclePose();
      if (!sourcePose) return { error: "No vehicle pose available for routing." };
      const startId = nearestRoutingNodeId(sourcePose);
      const goalId = nearestRoutingNodeId(destination);
      const nodePath = shortestRouteNodeIds(startId, goalId);
      if (!nodePath.length) return { error: "No road path found to the selected point." };
      const routePoints = [
        { lat: sourcePose.lat, lon: sourcePose.lon },
        ...nodePath.map((nodeId) => state.osmNodes.get(nodeId)).filter(Boolean).map((node) => ({ lat: node.lat, lon: node.lon })),
        { lat: destination.lat, lon: destination.lon }
      ].filter((point, index, items) => {
        const prev = items[index - 1];
        return !prev || Math.abs(prev.lat - point.lat) > 1e-7 || Math.abs(prev.lon - point.lon) > 1e-7;
      });
      return {
        destination,
        routePoints,
        distanceMeters: routePoints.slice(1).reduce((sum, point, index) => sum + geoDistanceMeters(routePoints[index], point), 0)
      };
    }
    function updateRoutePlannerMessage(message) {
      document.getElementById("taskPlannerSelection").textContent = message;
    }
    function resize(){ const r=canvas.parentElement.getBoundingClientRect(); canvas.width=r.width*devicePixelRatio; canvas.height=r.height*devicePixelRatio; canvas.style.width=r.width+"px"; canvas.style.height=r.height+"px"; ctx.setTransform(devicePixelRatio,0,0,devicePixelRatio,0,0); if(state.bounds && (!state.view.scale || state.view.scale === 1)) fitMap(); renderMap(); }
    function drawPath(points) {
      if (!points.length) return;
      const first = worldToScreen(geoToWorld(points[0].lat, points[0].lon));
      ctx.beginPath();
      ctx.moveTo(first.x, first.y);
      for (let index = 1; index < points.length; index += 1) {
        const p = worldToScreen(geoToWorld(points[index].lat, points[index].lon));
        ctx.lineTo(p.x, p.y);
      }
    }
    function drawVehicle(node, index) {
      const world = vehicleWorldPose(node, index);
      if (!world) return;
      const p = worldToScreen(world);
      const selected = node.node_id === state.selected;
      if (selected) {
        ctx.beginPath();
        ctx.arc(p.x, p.y, 24, 0, Math.PI * 2);
        ctx.strokeStyle = "rgba(71, 215, 196, 0.28)";
        ctx.lineWidth = 2;
        ctx.stroke();
      }
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(-world.heading);
      ctx.fillStyle = selected ? "#fdfdfd" : (node.online ? colors[index % colors.length] : "#9aa6b6");
      ctx.strokeStyle = selected ? colors[index % colors.length] : "#111827";
      ctx.lineWidth = selected ? 3 : 1.2;
      ctx.beginPath();
      ctx.roundRect(-13, -8, 26, 16, 4);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = selected ? colors[index % colors.length] : "#111827";
      ctx.beginPath();
      ctx.moveTo(11, 0);
      ctx.lineTo(2, -4);
      ctx.lineTo(2, 4);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      if (selected || state.view.scale > 1.4) {
        ctx.font = "700 11px Avenir Next, Microsoft YaHei, Arial";
        ctx.textAlign = "center";
        const label = node.node_id;
        const labelWidth = ctx.measureText(label).width + 12;
        ctx.fillStyle = "rgba(4, 12, 16, 0.78)";
        ctx.strokeStyle = "rgba(71, 215, 196, 0.28)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.roundRect(p.x - labelWidth / 2, p.y + 18, labelWidth, 19, 8);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#edf7f7";
        ctx.fillText(label, p.x, p.y + 31);
      }
    }
    function renderMap() {
      tiles.innerHTML = "";
      const width = canvas.width / devicePixelRatio;
      const height = canvas.height / devicePixelRatio;
      ctx.clearRect(0, 0, width, height);
      ctx.fillStyle = "#061116";
      ctx.fillRect(0, 0, width, height);
      const campus = worldToScreen(geoToWorld(3.0672267, 101.603841));
      const campusRadius = Math.max(90, Math.min(220, 130 * state.view.scale));
      const campusGradient = ctx.createRadialGradient(campus.x, campus.y, 8, campus.x, campus.y, campusRadius);
      campusGradient.addColorStop(0, "rgba(71, 215, 196, 0.22)");
      campusGradient.addColorStop(0.55, "rgba(71, 215, 196, 0.08)");
      campusGradient.addColorStop(1, "rgba(71, 215, 196, 0)");
      ctx.fillStyle = campusGradient;
      ctx.beginPath();
      ctx.arc(campus.x, campus.y, campusRadius, 0, Math.PI * 2);
      ctx.fill();
      state.polygons.forEach((item) => {
        drawPath(item.points);
        ctx.closePath();
        ctx.fillStyle = polygonFill(item.tags);
        ctx.strokeStyle = item.tags.building ? "rgba(137, 189, 198, 0.28)" : "rgba(110, 144, 156, 0.18)";
        ctx.lineWidth = item.tags.building ? 1.4 : 1;
        ctx.fill();
        ctx.stroke();
      });
      state.polygons.filter((item) => item.tags.building).forEach((item) => {
        drawPath(item.points);
        ctx.strokeStyle = "rgba(246, 149, 74, 0.16)";
        ctx.lineWidth = 0.8;
        ctx.stroke();
      });
      state.roads.forEach((item) => {
        drawPath(item.points);
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        ctx.strokeStyle = roadStroke(item.tags);
        ctx.lineWidth = roadWidth(item.tags);
        ctx.stroke();
      });
      state.roads.forEach((item) => {
        drawPath(item.points);
        ctx.setLineDash([8, 12]);
        ctx.strokeStyle = "rgba(114, 147, 156, 0.18)";
        ctx.lineWidth = Math.max(1, 1.1 * state.view.scale);
        ctx.stroke();
        ctx.setLineDash([]);
      });
      if (state.plannedRoute && state.plannedRoute.length >= 2) {
        drawPath(state.plannedRoute);
        ctx.strokeStyle = "rgba(246, 149, 74, 0.95)";
        ctx.lineWidth = Math.max(2, 2.4 * state.view.scale);
        ctx.setLineDash([10, 6]);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      drawCampusMarker();
      state.pois.forEach((poi) => drawPoi(poi));
      if (state.plannedDestination) drawDestinationMarker(state.plannedDestination);
      state.nodes.forEach((node, index) => drawVehicle(node, index));
    }
    function polygonFill(tags) {
      if (tags.building) return "rgba(48, 73, 82, 0.96)";
      if (tags.landuse === "grass" || tags.leisure === "park" || tags.natural === "wood") return "rgba(20, 72, 55, 0.72)";
      if (tags.amenity === "parking") return "rgba(61, 64, 72, 0.74)";
      if (tags.water || tags.natural === "water") return "rgba(38, 103, 128, 0.58)";
      return "rgba(21, 36, 43, 0.86)";
    }
    function roadStroke(tags) {
      if (["motorway","trunk","primary"].includes(tags.highway)) return "rgba(246, 149, 74, 0.78)";
      if (["secondary","tertiary"].includes(tags.highway)) return "rgba(91, 142, 155, 0.9)";
      if (["footway","path","pedestrian","steps"].includes(tags.highway)) return "rgba(105, 217, 196, 0.58)";
      return "rgba(67, 93, 103, 0.9)";
    }
    function roadWidth(tags) {
      const base = ["motorway","trunk","primary"].includes(tags.highway) ? 10 : ["secondary","tertiary"].includes(tags.highway) ? 7 : ["footway","path","pedestrian","steps"].includes(tags.highway) ? 3.2 : 5;
      return Math.max(1.2, base * state.view.scale);
    }
    function drawCampusMarker() {
      const p = worldToScreen(geoToWorld(3.0672267, 101.603841));
      ctx.fillStyle = "rgba(246, 149, 74, 0.95)";
      ctx.strokeStyle = "rgba(4, 12, 16, 0.85)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      const label = "Sunway University";
      ctx.font = "800 13px Avenir Next, Microsoft YaHei, Arial";
      const w = ctx.measureText(label).width + 18;
      ctx.fillStyle = "rgba(4, 12, 16, 0.82)";
      ctx.strokeStyle = "rgba(246, 149, 74, 0.35)";
      ctx.beginPath();
      ctx.roundRect(p.x + 11, p.y - 14, w, 25, 10);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#fff1df";
      ctx.textAlign = "left";
      ctx.fillText(label, p.x + 20, p.y + 3);
    }
    function drawPoi(poi) {
      const p = worldToScreen(geoToWorld(poi.lat, poi.lon));
      const radius = Math.max(3.5, Math.min(7, 5.5 * state.view.scale));
      const showLabel = state.view.scale > 0.8 && poi.name;
      ctx.fillStyle = poi.category.color;
      ctx.strokeStyle = "rgba(0,0,0,0.5)";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(p.x, p.y, radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      if (showLabel) {
        ctx.font = "700 10px Avenir Next, Microsoft YaHei, Arial";
        const label = poi.name.length > 28 ? poi.name.slice(0, 25) + "..." : poi.name;
        const w = ctx.measureText(label).width + 10;
        ctx.fillStyle = "rgba(5, 14, 18, 0.78)";
        ctx.strokeStyle = "rgba(122, 150, 156, 0.2)";
        ctx.beginPath();
        ctx.roundRect(p.x - w / 2, p.y - radius - 18, w, 15, 6);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "rgba(220,235,238,0.95)";
        ctx.textAlign = "center";
        ctx.fillText(label, p.x, p.y - radius - 7);
      }
    }
    function drawDestinationMarker(destination) {
      const p = worldToScreen(geoToWorld(destination.lat, destination.lon));
      ctx.beginPath();
      ctx.arc(p.x, p.y, 8, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(246, 149, 74, 0.95)";
      ctx.fill();
      ctx.strokeStyle = "rgba(255, 241, 223, 0.95)";
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    function nodeStatusInfo(node) {
      const health = node.telemetry && node.telemetry.health && node.telemetry.health.state;
      const hasTask = !!(node.task || (node.telemetry && node.telemetry.task));
      if (!node.online) return { label: "Offline", icon: "OFF", cls: "popup-offline" };
      if (hasTask) return { label: "Tasking", icon: "NAV", cls: "popup-tasking" };
      if (health && !["nominal", "working"].includes(String(health).toLowerCase())) return { label: "Abnormal", icon: "!", cls: "popup-abnormal" };
      return { label: "Online", icon: "ON", cls: "popup-online" };
    }
    function renderVehiclePopup() {
      if (!vehiclePopup) return;
      const node = state.nodes.find((item) => item.node_id === state.popupNodeId);
      if (!node) {
        vehiclePopup.classList.remove("visible");
        vehiclePopup.innerHTML = "";
        return;
      }
      const world = vehicleWorldPose(node, 0);
      if (!world) {
        vehiclePopup.classList.remove("visible");
        return;
      }
      const screen = worldToScreen(world);
      const battery = node.telemetry && node.telemetry.battery;
      const status = nodeStatusInfo(node);
      vehiclePopup.style.left = screen.x + "px";
      vehiclePopup.style.top = screen.y + "px";
      vehiclePopup.innerHTML =
        "<h3>" + escapeHtml(node.node_id) + "</h3>" +
        "<div class='popup-row'><span>Battery</span><strong>" + (battery ? Math.round(battery.soc) + "%" : "--") + "</strong></div>" +
        "<div class='popup-row'><span>Status</span><span class='popup-tag " + status.cls + "'><span class='popup-icon'>" + status.icon + "</span>" + status.label + "</span></div>";
      vehiclePopup.classList.add("visible");
    }
    function canvasPoint(event){ const r=canvas.getBoundingClientRect(); return { x:event.clientX-r.left, y:event.clientY-r.top }; }
    function toScreen(lat,lon){ return worldToScreen(geoToWorld(lat, lon)); }
    function screenToGeo(x,y){ const world=screenToWorld(x, y); return worldToGeo(world.x, world.y); }
    function drawOverlay(){ renderMap(); renderVehiclePopup(); }
    function renderFleet(nodes){
      state.nodes=nodes;
      const ids=new Set(nodes.map(n=>n.node_id));
      state.selectedNodes.forEach(id=>{if(!ids.has(id))state.selectedNodes.delete(id);});
      if((!state.selected||!ids.has(state.selected))&&nodes[0]) state.selected=nodes[0].node_id;
      renderTaskVehicles();
      renderMap();
      renderPanels();
      updateRemotePanel();
    }
    function nodeTaskText(n){ const task=n.task||(n.telemetry&&n.telemetry.task); return task ? (task.status||"--")+" "+(task.progress||0)+"%" : "--"; }
    function selectedNode(){ return state.nodes.find(n=>n.node_id===selectedId()) || state.nodes[0] || null; }
    function routeMeta(node){ return node && node.telemetry && node.telemetry.route ? node.telemetry.route : null; }
    function vehicleStatusInfo(node){
      const health = node.telemetry && node.telemetry.health && node.telemetry.health.state;
      const hasTask = !!(node.task || (node.telemetry && node.telemetry.task));
      if (!node.online) return { label: lang === "zh" ? "离线" : "Offline", cls: "offline" };
      if (health && !["nominal", "working"].includes(String(health).toLowerCase())) return { label: lang === "zh" ? "异常" : "Alert", cls: "error" };
      if (hasTask) return { label: lang === "zh" ? "任务中" : "Tasking", cls: "task" };
      return { label: lang === "zh" ? "在线" : "Online", cls: "online" };
    }
    function remoteActionLabel(action){ return ({forward:"Forward",reverse:"Reverse",stop:"Stop",left:"Left",right:"Right"})[action] || action; }
    function remoteActionText(action){
      if (lang === "zh") return ({forward:"前进",reverse:"后退",stop:"停止",left:"左转",right:"右转"})[action] || action;
      return remoteActionLabel(action);
    }
    function remoteErrorText(result){
      if (!result) return lang === "zh" ? "遥控指令未被接受。" : "Remote command was not accepted.";
      if (result.message) return result.message;
      if (result.error === "vehicle_offline") return lang === "zh" ? "当前车辆离线。" : "The selected vehicle is offline.";
      return result.error || (lang === "zh" ? "遥控指令发送失败。" : "Remote command failed.");
    }
    function updateRemotePanel(){
      const node = selectedNode();
      const hint = document.getElementById("remoteHint");
      const status = document.getElementById("remoteStatus");
      const buttons = Array.from(document.querySelectorAll("[data-control]"));
      const remoteVehicleId = document.getElementById("remoteVehicleId");
      const remoteVehicleState = document.getElementById("remoteVehicleState");
      const remoteVehicleMeta = document.getElementById("remoteVehicleMeta");
      if (!node) {
        remoteVehicleId.textContent = "--";
        remoteVehicleState.textContent = lang === "zh" ? "离线" : "Offline";
        remoteVehicleState.className = "status-chip offline";
        remoteVehicleMeta.textContent = lang === "zh" ? "请先从地图或车辆列表中选择一台车。" : "Choose a vehicle from the map or fleet list first.";
        hint.textContent = lang === "zh" ? "道路遥控：请先选择一台车辆。" : "Road-following remote: select a vehicle first.";
        status.textContent = lang === "zh" ? "还没有选择车辆。" : "No vehicle selected.";
        buttons.forEach(button => { button.disabled = true; });
        return;
      }
      const task = node.task || (node.telemetry && node.telemetry.task);
      const battery = node.telemetry && node.telemetry.battery;
      const health = node.telemetry && node.telemetry.health && node.telemetry.health.state;
      remoteVehicleId.textContent = node.node_id;
      remoteVehicleMeta.textContent = (lang === "zh" ? "电量 " : "Battery ") + (battery ? Math.round(battery.soc) + "%" : "--") + " · " + (lang === "zh" ? "任务 " : "Task ") + (task ? ((task.status || "--") + " " + (task.progress || 0) + "%") : "--");
      if (!node.online) {
        remoteVehicleState.textContent = lang === "zh" ? "离线" : "Offline";
        remoteVehicleState.className = "status-chip offline";
        hint.textContent = lang === "zh" ? "道路遥控：当前车辆离线，无法接收控制命令。" : "Road-following remote: the selected vehicle is offline and cannot accept commands.";
        status.textContent = lang === "zh" ? "请先开启 " + node.node_id + "。" : "Power on " + node.node_id + " first.";
        buttons.forEach(button => { button.disabled = true; });
        return;
      }
      if (health && !["nominal", "working"].includes(String(health))) {
        remoteVehicleState.textContent = lang === "zh" ? "异常" : "Alert";
        remoteVehicleState.className = "status-chip error";
      } else if (task) {
        remoteVehicleState.textContent = lang === "zh" ? "任务中" : "Tasking";
        remoteVehicleState.className = "status-chip task";
      } else {
        remoteVehicleState.textContent = lang === "zh" ? "在线" : "Online";
        remoteVehicleState.className = "status-chip online";
      }
      buttons.forEach(button => { button.disabled = false; });
      hint.textContent = lang === "zh"
        ? "道路遥控：前进和后退会沿地图道路移动，左转和右转会在进入路口前决定下一个分支。"
        : "Road-following remote: Forward and Reverse move along mapped roads. Use Left or Right before a junction to choose the next branch.";
      if (!status.textContent || /No vehicle selected|Power on|还没有选择车辆|请先开启/.test(status.textContent)) {
        status.textContent = lang === "zh"
          ? "遥控已就绪，不需要先创建导航任务。"
          : "Remote ready. You do not need to create a mission route first.";
      }
    }
    function renderMissionPanel() {
      const node = state.nodes.find(n=>n.node_id===taskVehicleId()) || selectedNode();
      const missionVehicleId = document.getElementById("missionVehicleId");
      const missionVehicleState = document.getElementById("missionVehicleState");
      const missionVehicleMeta = document.getElementById("missionVehicleMeta");
      if (!node) {
        missionVehicleId.textContent = "--";
        missionVehicleState.textContent = lang === "zh" ? "离线" : "Offline";
        missionVehicleState.className = "status-chip offline";
        missionVehicleMeta.textContent = lang === "zh" ? "请选择一台车辆来创建导航任务。" : "Select a vehicle to create a navigation mission.";
        return;
      }
      const health = node.telemetry && node.telemetry.health && node.telemetry.health.state;
      missionVehicleId.textContent = node.node_id;
      if (!node.online) {
        missionVehicleState.textContent = lang === "zh" ? "离线" : "Offline";
        missionVehicleState.className = "status-chip offline";
      } else if (health && !["nominal", "working"].includes(String(health))) {
        missionVehicleState.textContent = lang === "zh" ? "异常" : "Alert";
        missionVehicleState.className = "status-chip error";
      } else if (node.task || (node.telemetry && node.telemetry.task)) {
        missionVehicleState.textContent = lang === "zh" ? "任务中" : "Tasking";
        missionVehicleState.className = "status-chip task";
      } else {
        missionVehicleState.textContent = lang === "zh" ? "在线" : "Online";
        missionVehicleState.className = "status-chip online";
      }
      missionVehicleMeta.textContent = lang === "zh"
        ? "地图上点车会自动同步到这里。选点后直接发送导航任务，不需要再手写 JSON。"
        : "Selecting a vehicle on the map syncs it here. After choosing a destination, send navigation directly without editing JSON.";
    }
    function escapeHtml(value){ return String(value||"").replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;"); }
    function groupedNodes(){ const groups=[]; const byCompany=new Map(); state.nodes.forEach(n=>{ const company=n.customer||"未分组"; if(!byCompany.has(company)){ byCompany.set(company,[]); groups.push({company,nodes:byCompany.get(company)}); } byCompany.get(company).push(n); }); return groups; }
    function orderedNodeIds(){ return groupedNodes().flatMap(group=>group.nodes.map(n=>n.node_id)); }
    function selectRange(fromId,toId){ const ids=orderedNodeIds(); const from=ids.indexOf(fromId); const to=ids.indexOf(toId); if(from<0||to<0){ state.selectedNodes.add(toId); return; } const start=Math.min(from,to), end=Math.max(from,to); ids.slice(start,end+1).forEach(id=>state.selectedNodes.add(id)); }
    function setCompanySelection(company,checked){ state.nodes.filter(n=>(n.customer||"未分组")===company).forEach(n=>{ if(checked) state.selectedNodes.add(n.node_id); else state.selectedNodes.delete(n.node_id); }); }
    function rtkGpsText(n){ const positioning=n.telemetry&&n.telemetry.positioning; if(positioning&&positioning.rtk) return "RTK"; if(n.rtk_enabled) return "RTK pending"; return "GPS"; }
    function renderTaskVehicles(preferredId, forceSelect=false){ const select=document.getElementById("taskVehicle"); if(!select)return; const current=forceSelect ? preferredId : (select.value||preferredId||state.selected); select.innerHTML=state.nodes.map(n=>"<option value='"+escapeHtml(n.node_id)+"'>"+escapeHtml(n.node_id)+"</option>").join(""); select.value=state.nodes.some(n=>n.node_id===current)?current:(preferredId||state.selected||""); }
    function renderSoftwareVersions(){ const select=document.getElementById("softwareVersion"); if(!select)return; select.innerHTML=state.softwareVersions.map(item=>"<option value='"+escapeHtml(item.version)+"'>"+escapeHtml(item.version)+"</option>").join(""); select.disabled=!state.softwareVersions.length; document.getElementById("sendOta").disabled=!state.softwareVersions.length; }
    function renderPanels(){
      const selected=state.nodes.find(n=>n.node_id===state.selected)||state.nodes[0];
      const online=state.nodes.filter(n=>n.online).length;
      document.getElementById("mTotal").textContent=state.nodes.length;
      document.getElementById("mOnline").textContent=online;
      document.getElementById("mTasks").textContent=state.nodes.filter(n=>n.task).length;
      document.getElementById("selectedCount").textContent = lang === "zh"
        ? ("已选 " + state.selectedNodes.size + " 台")
        : (state.selectedNodes.size + " selected");
      const labels = {
        company: lang === "zh" ? "运营主体" : "Operator",
        battery: lang === "zh" ? "电量" : "Battery",
        mode: lang === "zh" ? "模式" : "Mode",
        task: lang === "zh" ? "任务" : "Task",
        pose: lang === "zh" ? "位置" : "Position",
        rtk: lang === "zh" ? "定位" : "Positioning",
        vehicles: lang === "zh" ? "车辆" : "Vehicles"
      };
      document.getElementById("nodeList").innerHTML=groupedNodes().map(group=>{
        const selectedInGroup=group.nodes.filter(n=>state.selectedNodes.has(n.node_id)).length;
        const checked=selectedInGroup===group.nodes.length&&group.nodes.length;
        const mixed=selectedInGroup>0&&selectedInGroup<group.nodes.length;
        const collapsed=state.collapsedCompanies.has(group.company);
        const rows=collapsed?"":("<div class='vehicle-grid'>"+group.nodes.map(n=>{
          const battery=n.telemetry&&n.telemetry.battery;
          const pose=n.telemetry&&n.telemetry.pose;
          const mode=n.telemetry&&n.telemetry.mode;
          const status = vehicleStatusInfo(n);
          return "<div class='vehicle-card "+(n.node_id===state.selected?"selected":"")+"' data-node='"+escapeHtml(n.node_id)+"'>"
            +"<div class='vehicle-check'><input type='checkbox' data-check='"+escapeHtml(n.node_id)+"' "+(state.selectedNodes.has(n.node_id)?"checked":"")+"></div>"
            +"<div class='vehicle-main'>"
            +"<div class='vehicle-top'>"
            +"<div class='vehicle-title'><strong>"+escapeHtml(n.node_id)+"</strong><span>"+escapeHtml((n.customer||"--")+" / "+(n.model||"--"))+"</span></div>"
            +"<div class='vehicle-badges'><span class='vehicle-badge "+status.cls+"'>"+escapeHtml(status.label)+"</span><span class='vehicle-badge "+(n.online?"online":"offline")+"'>"+(battery?Math.round(battery.soc)+"%":"--")+"</span></div>"
            +"</div>"
            +"<div class='vehicle-meta-grid'>"
            +"<div class='vehicle-meta'><label>"+labels.company+"</label><strong>"+escapeHtml(n.assembly||"--")+"</strong></div>"
            +"<div class='vehicle-meta'><label>"+labels.mode+"</label><strong>"+escapeHtml(mode||"--")+"</strong></div>"
            +"<div class='vehicle-meta'><label>"+labels.task+"</label><strong>"+escapeHtml(nodeTaskText(n))+"</strong></div>"
            +"<div class='vehicle-meta'><label>"+labels.rtk+"</label><strong>"+escapeHtml(rtkGpsText(n))+"</strong></div>"
            +"<div class='vehicle-meta'><label>"+labels.pose+"</label><strong>"+(pose?escapeHtml(pose.lat.toFixed(5)+", "+pose.lon.toFixed(5)):"--")+"</strong></div>"
            +"<div class='vehicle-meta'><label>"+labels.battery+"</label><strong>"+(battery?Math.round(battery.soc)+"%":"--")+"</strong></div>"
            +"</div>"
            +"</div>"
            +"</div>";
        }).join("")+"</div>");
        return "<div class='vehicle-group'><div class='vehicle-group-head' data-company='"+escapeHtml(group.company)+"'><input type='checkbox' data-company-check='"+escapeHtml(group.company)+"' "+(checked?"checked":"")+" data-mixed='"+(mixed?"1":"0")+"'><button class='collapse-toggle' data-collapse-company='"+escapeHtml(group.company)+"' title='Collapse company'>"+(collapsed?"+":"-")+"</button><div class='vehicle-group-title'><strong>"+escapeHtml(group.company)+"</strong><span>"+labels.vehicles+"</span></div><span class='vehicle-group-count'>"+selectedInGroup+"/"+group.nodes.length+"</span></div>"+rows+"</div>";
      }).join("");
      document.querySelectorAll(".vehicle-card[data-node]").forEach(row=>row.onclick=e=>{
        if(e.target&&e.target.matches("input[type='checkbox']"))return;
        const id=row.dataset.node;
        state.selected=id;
        renderTaskVehicles(id, true);
        if(e.shiftKey&&state.lastSelectedNode){ selectRange(state.lastSelectedNode,id); }
        state.lastSelectedNode=id;
        renderPanels();
        drawOverlay();
      });
      document.querySelectorAll("[data-check]").forEach(box=>box.onclick=e=>{
        e.stopPropagation();
        const id=box.dataset.check;
        if(e.shiftKey&&state.lastSelectedNode) selectRange(state.lastSelectedNode,id);
        else if(box.checked) state.selectedNodes.add(id);
        else state.selectedNodes.delete(id);
        state.selected=id;
        renderTaskVehicles(id, true);
        state.lastSelectedNode=id;
        renderPanels();
        drawOverlay();
      });
      document.querySelectorAll("[data-company-check]").forEach(box=>{ box.indeterminate=box.dataset.mixed==="1"; box.onclick=e=>{ e.stopPropagation(); setCompanySelection(box.dataset.companyCheck,box.checked); renderPanels(); }; });
      document.querySelectorAll("[data-collapse-company]").forEach(button=>button.onclick=e=>{ e.stopPropagation(); const company=button.dataset.collapseCompany; if(state.collapsedCompanies.has(company)) state.collapsedCompanies.delete(company); else state.collapsedCompanies.add(company); renderPanels(); });
      document.querySelectorAll(".vehicle-group-head[data-company]").forEach(row=>row.onclick=e=>{ if(e.target&&e.target.matches("input[type='checkbox'], button"))return; const company=row.dataset.company; const nodes=state.nodes.filter(n=>(n.customer||"未分组")===company); const all=nodes.every(n=>state.selectedNodes.has(n.node_id)); setCompanySelection(company,!all); renderPanels(); });
      if(selected){ const battery=selected.telemetry&&selected.telemetry.battery; const pose=selected.telemetry&&selected.telemetry.pose; const health=selected.telemetry&&selected.telemetry.health; const software=selected.telemetry&&selected.telemetry.software_version; document.getElementById("selVin").textContent=selected.node_id; document.getElementById("selInfo").innerHTML=escapeHtml((selected.customer||"--")+" / "+(selected.model||"--"))+"<br>Maker: "+escapeHtml(selected.assembly||"--")+" / Status: "+escapeHtml(selected.status||"--")+"<br>Battery: "+(battery?battery.soc+"%":"--")+" / Task: "+escapeHtml(nodeTaskText(selected))+"<br>Software: "+escapeHtml(software||selected.target_software_version||"--")+"<br>Health: "+escapeHtml(health&&health.state?health.state:"--")+"<br>"+(pose?pose.lat.toFixed(6)+", "+pose.lon.toFixed(6)+", heading "+(pose.heading_deg||0).toFixed(1):"--"); }
      renderMissionPanel();
      updateRemotePanel();
    }
    async function send(path, body){ return api(path,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(body)}); }
    const selectedId=()=>state.selected||(state.nodes[0]&&state.nodes[0].node_id);
    const taskVehicleId=()=>document.getElementById("taskVehicle").value||selectedId();
    const targetIds=()=>state.selectedNodes.size?Array.from(state.selectedNodes):[selectedId()].filter(Boolean);
    function clearRoutePlan(message = null) {
      state.plannedRoute = null;
      state.plannedDestination = null;
      state.taskPickMode = false;
      document.getElementById("pickDestination").textContent = "Pick Destination On Map";
      document.getElementById("taskPlannerHint").dataset.locked = "0";
      document.getElementById("taskPlannerHint").textContent = lang === "zh" ? "选择车辆后，点击“地图选点”，再在校园道路上点一个目标位置。" : "Select a vehicle, enable destination picking, then click a destination on the campus road network.";
      updateRoutePlannerMessage(message || (lang === "zh" ? "尚未选择目标点。" : "No destination selected."));
      renderMissionPanel();
      drawOverlay();
    }
    function buildTaskPayloadFromPlan() {
      const payload = { area_id: "global_demo_zone" };
      if (state.plannedRoute && state.plannedRoute.length >= 2 && state.plannedDestination) {
        payload.destination = state.plannedDestination;
        payload.route_points = state.plannedRoute;
      }
      return payload;
    }
    async function sendPowerToTargets(power){ for(const id of targetIds()) await send("/api/nodes/"+id+"/power",{power}); }
    async function sendOtaToTargets(){ const version=document.getElementById("softwareVersion").value; if(!version)return; for(const id of targetIds()) await send("/api/nodes/"+id+"/ota",{version}); }
    async function activateRtkForTargets(){ for(const id of targetIds()) await send("/api/nodes/"+id+"/rtk",{enabled:true}); }
    async function loadSoftwareVersions(){ state.softwareVersions=await api("/api/software-versions"); renderSoftwareVersions(); }
    document.getElementById("sendOta").onclick=()=>sendOtaToTargets();
    document.getElementById("activateRtk").onclick=()=>activateRtkForTargets();
    document.getElementById("powerOn").onclick=()=>sendPowerToTargets("on");
    document.getElementById("powerOff").onclick=()=>sendPowerToTargets("off");
    document.getElementById("modeAuto").onclick=()=>send("/api/nodes/"+selectedId()+"/mode",{mode:"auto"});
    document.getElementById("modeManual").onclick=()=>send("/api/nodes/"+selectedId()+"/mode",{mode:"manual"});
    document.querySelectorAll("[data-control]").forEach(button=>button.onclick=async()=>{
      const node = selectedNode();
      const action = button.dataset.control;
      const remoteStatus = document.getElementById("remoteStatus");
      if (!node) {
        remoteStatus.textContent = lang === "zh" ? "请先选择车辆。" : "Select a vehicle first.";
        updateRemotePanel();
        return;
      }
      const map = { forward:[1,0], reverse:[-1,0], stop:[0,0], left:[0,-1], right:[0,1] };
      const control = map[action];
      remoteStatus.textContent = lang === "zh"
        ? "正在向 " + node.node_id + " 发送" + remoteActionText(action) + "指令..."
        : "Sending " + remoteActionLabel(action) + " to " + node.node_id + "...";
      const result = await send("/api/nodes/"+node.node_id+"/control",{throttle:control[0],steer:control[1]});
      if (result && result.error) {
        remoteStatus.textContent = remoteErrorText(result);
      } else {
        remoteStatus.textContent = lang === "zh"
          ? node.node_id + " 已接受" + remoteActionText(action) + "指令。"
          : remoteActionLabel(action) + " accepted for " + node.node_id + ".";
      }
      updateRemotePanel();
    });
    document.getElementById("taskVehicle").onchange=event=>{ state.selected=event.target.value; clearRoutePlan(lang==="zh"?"切换车辆后已清空目标点。":"Destination cleared after switching vehicle."); renderTaskVehicles(event.target.value, true); renderPanels(); drawOverlay(); };
    document.getElementById("pickDestination").onclick=()=>{
      if (!taskVehicleId()) {
        updateRoutePlannerMessage(lang==="zh"?"请先选择车辆。":"Select a vehicle first.");
        return;
      }
      state.taskPickMode = !state.taskPickMode;
      document.getElementById("pickDestination").textContent = state.taskPickMode ? "Click Map To Choose" : "Pick Destination On Map";
      document.getElementById("taskPlannerHint").dataset.locked = state.taskPickMode ? "1" : "0";
      document.getElementById("taskPlannerHint").textContent = state.taskPickMode ? (lang === "zh" ? "请在地图道路上点击一个目标点来生成导航路线。" : "Click a road location on the map to generate a navigation route.") : (lang === "zh" ? "选择车辆后，点击“地图选点”，再在校园道路上点一个目标位置。" : "Select a vehicle, enable destination picking, then click a destination on the campus road network.");
      updateRoutePlannerMessage(state.taskPickMode ? (lang === "zh" ? "等待地图选点..." : "Waiting for a map destination...") : (state.plannedDestination ? document.getElementById("taskPlannerSelection").textContent : (lang === "zh" ? "尚未选择目标点。" : "No destination selected.")));
    };
    document.getElementById("clearRoutePlan").onclick=()=>clearRoutePlan();
    document.getElementById("createTask").onclick=async()=>{ const status=document.getElementById("taskStatus"); const vehicleId=taskVehicleId(); if(!vehicleId){ status.textContent=lang==="zh"?"请先选择车辆。":"Select a vehicle first."; return; } if(!(state.plannedRoute && state.plannedRoute.length >= 2 && state.plannedDestination)){ status.textContent=lang==="zh"?"请先在地图上选择导航目标点。":"Pick a navigation destination on the map first."; return; } const payload=buildTaskPayloadFromPlan(); status.textContent=(lang==="zh"?"正在向 ":"Publishing navigation to ")+vehicleId+(lang==="zh"?" 下发导航任务...":"..."); const result=await send("/api/tasks",{type:"point_to_point",node_id:vehicleId,payload}); if(result.error){ status.textContent=result.error+": "+(result.message||""); } else { status.textContent=result.mqtt_publish ? (lang==="zh"?"导航任务已下发至 ":"Navigation mission published to ")+vehicleId+"." : (lang==="zh"?"任务已创建。":"Task created."); clearRoutePlan((lang==="zh"?"目标点已发送到 ":"Destination dispatched to ")+vehicleId+"."); } };
    document.getElementById("logoutButton").onclick=()=>send("/api/logout",{}).then(()=>location.href="/login");
    api("/api/me").then(user=>{document.getElementById("currentUser").textContent=user.username+" / "+user.role;});
    canvas.addEventListener("pointerdown",e=>{state.dragging={x:e.clientX,y:e.clientY,view:{...state.view},moved:false};});
    canvas.addEventListener("pointermove",e=>{ if(!state.dragging)return; const dx=e.clientX-state.dragging.x; const dy=e.clientY-state.dragging.y; if(Math.hypot(dx,dy)>2) state.dragging.moved=true; state.view.x=state.dragging.view.x-dx/state.view.scale; state.view.y=state.dragging.view.y+dy/state.view.scale; renderMap();});
    canvas.addEventListener("pointerup",e=>{ if(!state.dragging||state.dragging.moved){state.dragging=null;return;} const point=canvasPoint(e); const hit=state.nodes.find((n,index)=>{ const world=vehicleWorldPose(n,index); if(!world)return false; const s=worldToScreen(world); return Math.hypot(s.x-point.x,s.y-point.y)<20;}); if(hit){state.selected=hit.node_id;state.popupNodeId=hit.node_id;renderTaskVehicles(hit.node_id, true);clearRoutePlan(lang==="zh"?"已同步地图选择的车辆。":"Vehicle synced from map selection.");renderPanels();drawOverlay(); state.dragging=null; return;} if(state.taskPickMode){ const destination=screenToGeo(point.x,point.y); const plan=planRouteToDestination(destination); if(plan.error){ updateRoutePlannerMessage(plan.error); } else { state.plannedRoute=plan.routePoints; state.plannedDestination=plan.destination; document.getElementById("taskPlannerHint").dataset.locked = "1"; document.getElementById("taskPlannerHint").textContent=(lang==="zh"?"已规划路线，确认后即可发送导航任务。":"Route planned. Review and send the navigation mission when ready."); updateRoutePlannerMessage((lang==="zh"?"目标点: ":"Destination: ")+plan.destination.lat.toFixed(6)+", "+plan.destination.lon.toFixed(6)+" | "+(lang==="zh"?"路线长度: ":"Route: ")+Math.round(plan.distanceMeters)+" m"); state.taskPickMode=false; document.getElementById("pickDestination").textContent="Pick Destination On Map"; renderMissionPanel(); drawOverlay(); } } else { state.popupNodeId=null; drawOverlay(); } state.dragging=null;});
    canvas.addEventListener("wheel",e=>{e.preventDefault(); const point=canvasPoint(e); const before=screenToWorld(point.x,point.y); state.view.scale=Math.max(0.05,Math.min(20,state.view.scale*Math.exp(-e.deltaY*0.001))); const after=screenToWorld(point.x,point.y); state.view.x+=before.x-after.x; state.view.y+=before.y-after.y; renderMap();},{passive:false});
    window.addEventListener("resize",resize);
    applyLang();
    resize();
    clearRoutePlan();
    updateRemotePanel();
    fetch("/assets/map.osm").then(r=>r.text()).then(parseMap).then(renderMap);
    fetch("/api/nodes").then(r=>{ if(r.status===401) location.href="/login"; return r.json(); }).then(renderFleet);
    new EventSource("/stream/fleet").addEventListener("fleet",e=>renderFleet(JSON.parse(e.data)));
    loadSoftwareVersions();
  </script>
</body>
</html>`;
}
