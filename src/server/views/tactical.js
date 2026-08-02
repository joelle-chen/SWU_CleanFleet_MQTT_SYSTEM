export function dashboardHtml() {
  return `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Sunway University ACVMS Tactical View</title>
  <style>
    :root {
      color-scheme: dark;
      --panel: rgba(7, 17, 22, 0.84);
      --line: rgba(122, 150, 156, 0.18);
      --text: #edf7f7;
      --muted: #8ea8ac;
      --accent: #47d7c4;
      --warn: #f6954a;
      font-family: "Avenir Next", "Trebuchet MS", "Microsoft YaHei", sans-serif;
    }
    * { box-sizing: border-box; }
    html, body {
      width: 100%;
      height: 100%;
      margin: 0;
      overflow: hidden;
      background:
        radial-gradient(circle at 10% 15%, rgba(71, 215, 196, 0.12), transparent 25%),
        radial-gradient(circle at 90% 10%, rgba(246, 149, 74, 0.12), transparent 18%),
        linear-gradient(135deg, #031015 0%, #07161d 50%, #051118 100%);
      color: var(--text);
    }
    body::before {
      content: "";
      position: fixed;
      inset: 0;
      background-image:
        linear-gradient(rgba(130, 161, 170, 0.05) 1px, transparent 1px),
        linear-gradient(90deg, rgba(130, 161, 170, 0.05) 1px, transparent 1px);
      background-size: 32px 32px;
      pointer-events: none;
    }
    #scene { display: block; width: 100vw; height: 100vh; cursor: grab; background: transparent; }
    #scene.dragging { cursor: grabbing; }
    .panel {
      position: fixed;
      top: 16px;
      left: 16px;
      width: min(384px, calc(100vw - 32px));
      padding: 16px;
      border: 1px solid var(--line);
      border-radius: 20px;
      background: var(--panel);
      box-shadow: 0 20px 60px rgba(0, 0, 0, 0.36);
      backdrop-filter: blur(14px);
    }
    .panel header { display: flex; justify-content: space-between; gap: 12px; padding-bottom: 12px; border-bottom: 1px solid var(--line); }
    h1 { margin: 0; font-size: 22px; letter-spacing: -0.03em; }
    p { margin: 5px 0 0; color: var(--muted); font-size: 13px; line-height: 1.55; }
    .tools { display: flex; gap: 6px; }
    button {
      height: 36px;
      min-width: 36px;
      border: 1px solid var(--line);
      border-radius: 12px;
      background: rgba(10, 21, 26, 0.84);
      color: var(--text);
      font-size: 13px;
    }
    button:hover { border-color: rgba(71, 215, 196, 0.42); color: var(--accent); }
    .selected, .telemetry, .fleet-list { padding-top: 14px; }
    .label { color: var(--muted); font-size: 11px; text-transform: uppercase; letter-spacing: 0.1em; }
    .vin { margin-top: 4px; overflow-wrap: anywhere; font-size: 17px; font-weight: 700; }
    dl { display: grid; grid-template-columns: 92px 1fr; gap: 8px 12px; margin: 12px 0 0; font-size: 13px; }
    dt { color: var(--muted); }
    dd { margin: 0; min-width: 0; overflow-wrap: anywhere; }
    .qr-block { display: grid; grid-template-columns: 1fr 132px; align-items: center; gap: 12px; margin-top: 14px; padding-top: 14px; border-top: 1px solid var(--line); }
    #vinQr { width: 132px; height: 132px; border: 1px solid var(--line); border-radius: 12px; background: #ffffff; }
    .telemetry { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }
    .tile { min-height: 58px; padding: 11px; border: 1px solid var(--line); border-radius: 14px; background: rgba(10, 21, 26, 0.74); }
    .tile span { display: block; color: var(--muted); font-size: 12px; }
    .tile strong { display: block; margin-top: 6px; font-size: 16px; }
    .fleet-list { max-height: 180px; overflow: auto; border-top: 1px solid var(--line); margin-top: 14px; }
    .row { display: grid; grid-template-columns: 10px 1fr auto; gap: 8px; align-items: center; padding: 8px 2px; border-bottom: 1px solid rgba(122, 150, 156, 0.08); font-size: 12px; cursor: pointer; }
    .dot { width: 9px; height: 9px; border-radius: 50%; background: #768b91; box-shadow: 0 0 0 4px rgba(118, 139, 145, 0.1); }
    .dot.online { background: var(--accent); box-shadow: 0 0 0 4px rgba(71, 215, 196, 0.16); }
    .status { color: var(--muted); }
    @media (max-width: 720px) {
      .panel { top: auto; right: 10px; bottom: 10px; left: 10px; width: auto; max-height: 58vh; overflow: auto; }
      .qr-block { grid-template-columns: 1fr 112px; }
      #vinQr { width: 112px; height: 112px; }
      .fleet-list { display: none; }
    }
  </style>
</head>
<body>
  <canvas id="scene" aria-label="Sunway University ACVMS tactical fleet map"></canvas>
  <aside class="panel">
    <header>
      <div>
        <h1>Sunway University Tactical View</h1>
        <p id="summary">Loading Sunway campus tactical map...</p>
      </div>
      <div class="tools">
        <button id="fitMap" title="Fit map">Fit</button>
      </div>
    </header>
    <section class="selected">
      <div class="label">Selected Asset</div>
      <div id="selectedVin" class="vin">None</div>
      <dl id="selectedData"></dl>
      <div class="qr-block">
        <div>
          <div class="label">Vehicle ID</div>
          <p>Scan or inspect the selected vehicle identity inside the isolated Sunway University fleet demo.</p>
        </div>
        <canvas id="vinQr" width="132" height="132" aria-label="Vehicle ID QR code"></canvas>
      </div>
    </section>
    <section class="telemetry">
      <div class="tile"><span>Fleet Live</span><strong id="onlineValue">0</strong></div>
      <div class="tile"><span>Battery</span><strong id="batteryValue">--</strong></div>
      <div class="tile"><span>Mission</span><strong id="taskValue">--</strong></div>
    </section>
    <section class="fleet-list" id="fleetList"></section>
  </aside>
  <script src="/assets/qrcode.js"></script>
  <script>
    const canvas = document.getElementById("scene");
    const ctx = canvas.getContext("2d");
    const summary = document.getElementById("summary");
    const selectedVin = document.getElementById("selectedVin");
    const selectedData = document.getElementById("selectedData");
    const onlineValue = document.getElementById("onlineValue");
    const batteryValue = document.getElementById("batteryValue");
    const taskValue = document.getElementById("taskValue");
    const fleetList = document.getElementById("fleetList");
    const qrCanvas = document.getElementById("vinQr");
    const fitMapButton = document.getElementById("fitMap");

    const colors = ["#2374ab", "#1f8f5f", "#c27c1a", "#a94442", "#7c5cc4", "#168c86", "#bf5b17"];
    const state = {
      dpr: 1,
      nodes: new Map(),
      roads: [],
      polygons: [],
      roadSegments: [],
      pois: [],
      bounds: null,
      robots: [],
      selected: null,
      view: { x: 0, y: 0, scale: 1 },
      pointer: { down: false, moved: false, x: 0, y: 0 }
    };
    const poiCats = {
      food: { color: "#f6954a", keys: ["restaurant","cafe","fast_food","food_court","pub","bar","ice_cream","bakery"] },
      shop: { color: "#47a0d7", keys: ["convenience","supermarket","clothes","department_store","mall","hairdresser","chemist","electronics","gift","books","mobile_phone","car_repair"] },
      transport: { color: "#47d7c4", keys: ["bus_stop","bus_station","taxi","parking","parking_entrance","bicycle_parking","ferry_terminal"] },
      tourism: { color: "#c47cd4", keys: ["attraction","hotel","hostel","museum","viewpoint","theme_park","zoo","artwork"] },
      service: { color: "#d4c47c", keys: ["bank","atm","place_of_worship","school","university","college","library","hospital","clinic","pharmacy","police","post_office","toilets"] },
      other: { color: "#8899a6", keys: [] }
    };
    function classifyPoi(tags) {
      if (tags.amenity) {
        for (const cat of [poiCats.food, poiCats.transport, poiCats.service]) {
          if (cat.keys.includes(tags.amenity)) return cat;
        }
      }
      if (tags.shop && poiCats.shop.keys.includes(tags.shop)) return poiCats.shop;
      if (tags.tourism && poiCats.tourism.keys.includes(tags.tourism)) return poiCats.tourism;
      if (tags.leisure && ["pitch","swimming_pool","park","playground","sports_centre","fitness_centre"].includes(tags.leisure)) return poiCats.tourism;
      if (tags.public_transport) return poiCats.transport;
      if (tags.highway === "bus_stop") return poiCats.transport;
      if (tags.railway === "station") return poiCats.transport;
      return poiCats.other;
    }

    function resize() {
      state.dpr = Math.max(1, Math.min(2, window.devicePixelRatio || 1));
      canvas.width = Math.floor(window.innerWidth * state.dpr);
      canvas.height = Math.floor(window.innerHeight * state.dpr);
      canvas.style.width = window.innerWidth + "px";
      canvas.style.height = window.innerHeight + "px";
      ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0);
      fitMap();
      draw();
    }

    function parseMap(osmText) {
      const doc = new DOMParser().parseFromString(osmText, "application/xml");
      const boundsEl = doc.querySelector("bounds");
      state.bounds = {
        minLat: Number(boundsEl.getAttribute("minlat")),
        minLon: Number(boundsEl.getAttribute("minlon")),
        maxLat: Number(boundsEl.getAttribute("maxlat")),
        maxLon: Number(boundsEl.getAttribute("maxlon"))
      };
      state.pois = [];
      doc.querySelectorAll("node").forEach(function(node) {
        const id = node.getAttribute("id");
        const lat = Number(node.getAttribute("lat"));
        const lon = Number(node.getAttribute("lon"));
        state.nodes.set(id, { lat, lon });
        const tags = {};
        node.querySelectorAll("tag").forEach(function(tag) {
          tags[tag.getAttribute("k")] = tag.getAttribute("v");
        });
        if (Object.keys(tags).length > 0) {
          const category = classifyPoi(tags);
          const name = tags.name || tags["name:en"] || tags["name:zh"] || "";
          state.pois.push({ id, lat, lon, tags, category, name });
        }
      });
      doc.querySelectorAll("way").forEach(function(way) {
        const tags = {};
        way.querySelectorAll("tag").forEach(function(tag) { tags[tag.getAttribute("k")] = tag.getAttribute("v"); });
        const points = Array.from(way.querySelectorAll("nd")).map(function(nd) {
          return state.nodes.get(nd.getAttribute("ref"));
        }).filter(Boolean);
        if (points.length < 2) return;
        if (tags.highway) state.roads.push({ points, tags });
        if (points[0] === points[points.length - 1] || tags.building || tags.landuse || tags.amenity) {
          state.polygons.push({ points, tags });
        }
      });
      buildRoadSegments();
      fitMap();
    }

    function buildRoadSegments() {
      let total = 0;
      state.roadSegments = [];
      state.roads.forEach(function(road) {
        for (let i = 1; i < road.points.length; i += 1) {
          const a = geoToWorld(road.points[i - 1].lat, road.points[i - 1].lon);
          const b = geoToWorld(road.points[i].lat, road.points[i].lon);
          const length = Math.hypot(b.x - a.x, b.y - a.y);
          if (length < 1) continue;
          total += length;
          state.roadSegments.push({ a, b, length, total });
        }
      });
    }

    function geoToWorld(lat, lon) {
      const b = state.bounds;
      const originLat = (b.minLat + b.maxLat) / 2;
      const originLon = (b.minLon + b.maxLon) / 2;
      const metersLat = 111320;
      const metersLon = Math.cos(originLat * Math.PI / 180) * metersLat;
      return { x: (lon - originLon) * metersLon, y: (lat - originLat) * metersLat };
    }

    function worldToGeo(x, y) {
      const b = state.bounds;
      const originLat = (b.minLat + b.maxLat) / 2;
      const originLon = (b.minLon + b.maxLon) / 2;
      const metersLat = 111320;
      const metersLon = Math.cos(originLat * Math.PI / 180) * metersLat;
      return { lat: originLat + y / metersLat, lon: originLon + x / metersLon };
    }

    function worldToScreen(point) {
      return {
        x: window.innerWidth / 2 + (point.x - state.view.x) * state.view.scale,
        y: window.innerHeight / 2 - (point.y - state.view.y) * state.view.scale
      };
    }

    function screenToWorld(x, y) {
      return {
        x: state.view.x + (x - window.innerWidth / 2) / state.view.scale,
        y: state.view.y - (y - window.innerHeight / 2) / state.view.scale
      };
    }

    function fitMap() {
      if (!state.bounds) return;
      const min = geoToWorld(state.bounds.minLat, state.bounds.minLon);
      const max = geoToWorld(state.bounds.maxLat, state.bounds.maxLon);
      const pad = 76;
      state.view.x = (min.x + max.x) / 2;
      state.view.y = (min.y + max.y) / 2;
      state.view.scale = Math.max(0.1, Math.min((window.innerWidth - pad * 2) / Math.abs(max.x - min.x), (window.innerHeight - pad * 2) / Math.abs(max.y - min.y)));
    }

    function hashString(value) {
      let h = 2166136261;
      for (let i = 0; i < value.length; i += 1) {
        h ^= value.charCodeAt(i);
        h = Math.imul(h, 16777619);
      }
      return h >>> 0;
    }

    function fallbackPosition(nodeId) {
      const total = state.roadSegments.length ? state.roadSegments[state.roadSegments.length - 1].total : 1;
      const seed = hashString(nodeId);
      const target = (seed / 4294967295) * total;
      const seg = state.roadSegments.find(function(item) { return item.total >= target; }) || state.roadSegments[0];
      if (!seg) return { x: 0, y: 0, heading: 0 };
      const before = seg.total - seg.length;
      const t = Math.max(0, Math.min(1, (target - before) / seg.length));
      const x = seg.a.x + (seg.b.x - seg.a.x) * t;
      const y = seg.a.y + (seg.b.y - seg.a.y) * t;
      return { x, y, heading: Math.atan2(seg.b.y - seg.a.y, seg.b.x - seg.a.x) };
    }

    function poseOnMap(pose) {
      if (!pose || !state.bounds) return false;
      return pose.lat >= state.bounds.minLat && pose.lat <= state.bounds.maxLat && pose.lon >= state.bounds.minLon && pose.lon <= state.bounds.maxLon;
    }

    function renderFleet(nodes) {
      state.robots = nodes.map(function(node, index) {
        const pose = node.telemetry && node.telemetry.pose;
        const fallback = fallbackPosition(node.node_id);
        const world = poseOnMap(pose) ? geoToWorld(pose.lat, pose.lon) : fallback;
        const heading = poseOnMap(pose) ? ((pose.heading_deg || 0) - 90) * Math.PI / 180 : fallback.heading;
        return { node, index, x: world.x, y: world.y, heading };
      });
      if (!state.selected && state.robots.length) state.selected = state.robots[0].node.node_id;
      updatePanel();
      draw();
    }

    function drawPath(points) {
      if (!points.length) return;
      const first = worldToScreen(geoToWorld(points[0].lat, points[0].lon));
      ctx.beginPath();
      ctx.moveTo(first.x, first.y);
      for (let i = 1; i < points.length; i += 1) {
        const p = worldToScreen(geoToWorld(points[i].lat, points[i].lon));
        ctx.lineTo(p.x, p.y);
      }
    }

    function draw() {
      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
      ctx.fillStyle = "#061116";
      ctx.fillRect(0, 0, window.innerWidth, window.innerHeight);
      state.polygons.forEach(function(item) {
        drawPath(item.points);
        ctx.closePath();
        ctx.fillStyle = item.tags.building ? "rgba(36, 55, 63, 0.92)" : item.tags.landuse === "grass" ? "rgba(16, 45, 39, 0.74)" : "rgba(18, 31, 38, 0.82)";
        ctx.strokeStyle = "rgba(110, 144, 156, 0.14)";
        ctx.lineWidth = 1;
        ctx.fill();
        ctx.stroke();
      });
      state.roads.forEach(function(item) {
        drawPath(item.points);
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        ctx.strokeStyle = item.tags.highway === "motorway" ? "rgba(58, 82, 94, 0.9)" : "rgba(45, 65, 75, 0.84)";
        ctx.lineWidth = Math.max(1.5, (item.tags.highway === "motorway" ? 13 : 6) * state.view.scale);
        ctx.stroke();
      });
      state.roads.forEach(function(item) {
        drawPath(item.points);
        ctx.setLineDash([8, 12]);
        ctx.strokeStyle = "rgba(114, 147, 156, 0.18)";
        ctx.lineWidth = Math.max(1, 1.1 * state.view.scale);
        ctx.stroke();
        ctx.setLineDash([]);
      });
      state.pois.forEach(drawPoi);
      state.robots.forEach(drawRobot);
    }

    function drawPoi(poi) {
      const p = worldToScreen(geoToWorld(poi.lat, poi.lon));
      const radius = Math.max(2.5, Math.min(5, 4.5 * state.view.scale));
      const showLabel = state.view.scale > 1.2 && poi.name;
      ctx.fillStyle = poi.category.color;
      ctx.strokeStyle = "rgba(0,0,0,0.5)";
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.arc(p.x, p.y, radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      if (showLabel) {
        ctx.fillStyle = "rgba(220,235,238,0.95)";
        ctx.font = "9px Avenir Next, Microsoft YaHei, Arial";
        ctx.textAlign = "center";
        ctx.fillText(poi.name, p.x, p.y - radius - 3);
      }
    }

    function drawRobot(robot) {
      const p = worldToScreen(robot);
      const selected = robot.node.node_id === state.selected;
      const color = robot.node.online ? colors[robot.index % colors.length] : "#9aa6b6";
      const length = selected ? 28 : 22;
      const width = selected ? 18 : 14;
      if (selected) {
        ctx.beginPath();
        ctx.arc(p.x, p.y, 24, 0, Math.PI * 2);
        ctx.strokeStyle = "rgba(71, 215, 196, 0.28)";
        ctx.lineWidth = 2;
        ctx.stroke();
      }
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(-robot.heading);
      ctx.fillStyle = selected ? "#fdfdfd" : color;
      ctx.strokeStyle = selected ? "#f6954a" : "rgba(0,0,0,0.42)";
      ctx.lineWidth = selected ? 3 : 1.2;
      ctx.beginPath();
      ctx.roundRect(-length / 2, -width / 2, length, width, 4);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = selected ? "#f6954a" : "#111820";
      ctx.beginPath();
      ctx.moveTo(length / 2 - 2, 0);
      ctx.lineTo(length / 2 - 9, -width * 0.28);
      ctx.lineTo(length / 2 - 9, width * 0.28);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      if (selected) {
        ctx.fillStyle = "#edf7f7";
        ctx.font = "600 11px Avenir Next, Microsoft YaHei, Arial";
        ctx.textAlign = "center";
        ctx.fillText(robot.node.node_id.slice(-6), p.x, p.y + 27);
      }
    }

    function pickRobot(x, y) {
      const world = screenToWorld(x, y);
      let best = null;
      let bestDistance = Infinity;
      state.robots.forEach(function(robot) {
        const distance = Math.hypot(robot.x - world.x, robot.y - world.y);
        if (distance < Math.max(6, 24 / state.view.scale) && distance < bestDistance) {
          best = robot;
          bestDistance = distance;
        }
      });
      return best;
    }

    function updatePanel() {
      const robot = state.robots.find(function(item) { return item.node.node_id === state.selected; }) || state.robots[0];
      if (!robot) {
        selectedVin.textContent = "None";
        selectedData.innerHTML = "";
        return;
      }
      state.selected = robot.node.node_id;
      const node = robot.node;
      const pose = node.telemetry && node.telemetry.pose;
      const task = node.task || (node.telemetry && node.telemetry.task);
      const battery = node.telemetry && node.telemetry.battery;
      selectedVin.textContent = node.node_id;
      selectedData.innerHTML =
        "<dt>Status</dt><dd>" + (node.online ? "online" : "offline") + "</dd>" +
        "<dt>Operator</dt><dd>" + escapeHtml(node.customer || "--") + "</dd>" +
        "<dt>Platform</dt><dd>" + escapeHtml(node.model || "--") + "</dd>" +
        "<dt>Battery</dt><dd>" + (battery ? battery.soc + "%" : "--") + "</dd>" +
        "<dt>Mission</dt><dd>" + (task ? task.status + " " + (task.progress || 0) + "%" : "--") + "</dd>" +
        "<dt>GPS</dt><dd>" + (pose ? pose.lat.toFixed(7) + ", " + pose.lon.toFixed(7) : "--") + "</dd>" +
        "<dt>Software</dt><dd>" + escapeHtml(node.telemetry && node.telemetry.software_version || "--") + "</dd>";
      onlineValue.textContent = state.robots.filter(function(item) { return item.node.online; }).length + "/" + state.robots.length;
      batteryValue.textContent = battery ? battery.soc + "%" : "--";
      taskValue.textContent = task ? task.status : "--";
      drawQr(node.node_id);
      renderList();
    }

    function renderList() {
      fleetList.innerHTML = state.robots.slice(0, 80).map(function(robot) {
        const node = robot.node;
        const task = node.task || (node.telemetry && node.telemetry.task);
        return "<div class='row' data-node='" + node.node_id + "'>" +
          "<span class='dot " + (node.online ? "online" : "") + "'></span>" +
          "<span>" + node.node_id + "</span>" +
          "<span class='status'>" + (task ? task.status : (node.online ? "online" : "offline")) + "</span>" +
        "</div>";
      }).join("");
      fleetList.querySelectorAll(".row").forEach(function(row) {
        row.addEventListener("click", function() {
          state.selected = row.getAttribute("data-node");
          updatePanel();
          draw();
        });
      });
      summary.textContent = state.roads.length + " roads, " + state.robots.length + " nodes, live telemetry";
    }

    function drawQr(value) {
      if (!qrCanvas || typeof qrcode !== "function") return;
      const qr = qrcode(0, "M");
      qr.addData(value);
      qr.make();
      const qrCtx = qrCanvas.getContext("2d");
      const modules = qr.getModuleCount();
      const padding = 10;
      const size = qrCanvas.width;
      const cell = Math.floor((size - padding * 2) / modules);
      const offset = Math.floor((size - cell * modules) / 2);
      qrCtx.fillStyle = "#ffffff";
      qrCtx.fillRect(0, 0, size, size);
      qrCtx.fillStyle = "#111820";
      for (let row = 0; row < modules; row += 1) {
        for (let col = 0; col < modules; col += 1) {
          if (qr.isDark(row, col)) qrCtx.fillRect(offset + col * cell, offset + row * cell, cell, cell);
        }
      }
    }

    function escapeHtml(value) {
      return String(value || "").replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
    }

    canvas.addEventListener("pointerdown", function(event) {
      canvas.setPointerCapture(event.pointerId);
      canvas.classList.add("dragging");
      state.pointer = { down: true, moved: false, x: event.clientX, y: event.clientY };
    });
    canvas.addEventListener("pointermove", function(event) {
      if (!state.pointer.down) return;
      const dx = event.clientX - state.pointer.x;
      const dy = event.clientY - state.pointer.y;
      if (Math.hypot(dx, dy) > 2) state.pointer.moved = true;
      state.view.x -= dx / state.view.scale;
      state.view.y += dy / state.view.scale;
      state.pointer.x = event.clientX;
      state.pointer.y = event.clientY;
      draw();
    });
    canvas.addEventListener("pointerup", function(event) {
      canvas.classList.remove("dragging");
      const wasDrag = state.pointer.moved;
      state.pointer.down = false;
      if (!wasDrag) {
        const robot = pickRobot(event.clientX, event.clientY);
        if (robot) {
          state.selected = robot.node.node_id;
          updatePanel();
          draw();
        }
      }
    });
    canvas.addEventListener("wheel", function(event) {
      event.preventDefault();
      const before = screenToWorld(event.clientX, event.clientY);
      const zoom = Math.exp(-event.deltaY * 0.001);
      state.view.scale = Math.max(0.05, Math.min(20, state.view.scale * zoom));
      const after = screenToWorld(event.clientX, event.clientY);
      state.view.x += before.x - after.x;
      state.view.y += before.y - after.y;
      draw();
    }, { passive: false });
    fitMapButton.addEventListener("click", function() { fitMap(); draw(); });
    window.addEventListener("resize", resize);

    async function init() {
      resize();
      const osmText = await fetch("/assets/map.osm").then(function(res) { return res.text(); });
      parseMap(osmText);
      const nodes = await fetch("/api/nodes").then(function(res) { return res.json(); });
      renderFleet(nodes);
      const events = new EventSource("/stream/fleet");
      events.addEventListener("fleet", function(event) { renderFleet(JSON.parse(event.data)); });
    }
    init().catch(function(error) {
      console.error(error);
      summary.textContent = "Failed to load Sunway University tactical view";
    });
  </script>
</body>
</html>`;
}
