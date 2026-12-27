/**
 * Pinewater • a living landscape for Home Assistant
 * Concept and direction by @manismellrubber, made with Dexter (AI).
 * No build step. The artwork and editor live in this file.
 */
(() => {
  "use strict";
  if (customElements.get("pinewater-card")) return;
  const DEFAULT_SUN = "sun.sun";

  // An empty slot stays unbound. Names describe the drawing, not the user's rooms.
  const fields = [
    ["weather", "Weather", "weather"],
    ["sun", "Sky lighting", "sun"],
    ["indoor", "Fireplace · indoor temperature", "sensor"],
    ["truck", "Red pickup", "person"],
    ["sedan", "Silver sedan", "person"],
    ["garage", "Garage door", "cover"],
    ["loft_left", "Upstairs left", "light"],
    ["loft_right", "Upstairs right", "light"],
    ["loft_lower", "Upstairs right · lower pane (optional)", "light"],
    ["ground_left", "Downstairs left", "light"],
    ["ground_right", "Downstairs right · fireplace side", "light"],
    ["entry", "Entry door", "light"],
    ["entry_lower", "Entry door · lower pane (optional)", "light"],
    ["skylight", "Roof skylight", "light"],
    ["skylight_lower", "Roof skylight · lower pane (optional)", "light"],
    ["lanterns", "Porch and dock lanterns", "light"],
  ];

  class PinewaterEditor extends HTMLElement {
    constructor() {
      super();
      this.attachShadow({ mode: "open" });
    }
    setConfig(config) {
      // Keep the default visible to dashboard filters when an older card is edited.
      this.config = { sun: DEFAULT_SUN, ...config };
      this.render();
    }
    set hass(value) {
      this.ha = value;
      this.render();
    }
    change(key, value) {
      const next = { ...this.config };
      if (value === "") delete next[key];
      else next[key] = value;
      this.config = next;
      this.dispatchEvent(
        new CustomEvent("config-changed", {
          bubbles: true,
          composed: true,
          detail: { config: next },
        }),
      );
    }
    render() {
      if (!this.config || !this.ha) return;
      const domains = new Set(fields.map((row) => row[2]));
      const options = Object.values(this.ha.states)
        .filter(
          (x) =>
            domains.has(x.entity_id.split(".")[0]) &&
            (!x.entity_id.startsWith("sensor.") ||
              x.attributes.device_class === "temperature" ||
              ["°C", "°F"].includes(x.attributes.unit_of_measurement)),
        )
        .map((x) => [x.entity_id, x.attributes.friendly_name || x.entity_id])
        .sort((a, b) => a[1].localeCompare(b[1]));
      const signature = JSON.stringify(options);
      if (this.signature !== signature) {
        this.signature = signature;
        const root = this.shadowRoot;
        root.innerHTML = `<style>
   label{display:grid;gap:5px;margin:12px 0;font-size:14px}
   input,select{font:inherit;color:var(--primary-text-color,inherit);background:var(--card-background-color,Canvas);padding:10px;border-radius:7px;border:1px solid var(--divider-color,#999);width:100%;box-sizing:border-box;min-width:0}
   p{font-size:14px;line-height:1.45}</style>
   <p>Pick any entities you want to show. A second pane follows the first unless you assign it separately. Anyone who sees this display can infer presence from parked vehicles.</p>`;
        for (const [key, title, domain] of fields) {
          const label = document.createElement("label");
          label.textContent = title;
          const input = document.createElement("select");
          input.name = key;
          if (key !== "sun") input.add(new Option("Unassigned", ""));
          for (const [id, name] of options)
            if (id.startsWith(domain + "."))
              input.add(new Option(name + " · " + id, id));
          input.onchange = () => this.change(key, input.value);
          label.append(input);
          root.append(label);
          if (key === "indoor") {
            const l = document.createElement("label");
            l.textContent = "Fire comes on above (°F)";
            const threshold = document.createElement("input");
            threshold.name = "fire_above_f";
            threshold.type = "number";
            threshold.step = "any";
            threshold.onchange = () =>
              this.change(
                "fire_above_f",
                threshold.value === "" ? "" : threshold.valueAsNumber,
              );
            l.append(threshold);
            root.append(l);
          }
        }
      }
      for (const control of this.shadowRoot.querySelectorAll("select,input")) {
        const val = String(
          this.config[control.name] ??
            (control.name === "fire_above_f" ? 70 : ""),
        );
        if (
          control.tagName === "SELECT" &&
          val &&
          ![...control.options].some((o) => o.value === val)
        )
          control.add(new Option("Unavailable · " + val, val));
        if (control.value !== val) control.value = val;
      }
    }
  }
  class PinewaterCard extends HTMLElement {
    static getConfigElement() {
      return document.createElement("pinewater-editor");
    }
    static getStubConfig() {
      // Some kiosks forward updates only for entities named in the dashboard.
      return { sun: DEFAULT_SUN, fire_above_f: 70 };
    }
    constructor() {
      super();
      this.attachShadow({ mode: "open" });
    }
    setConfig(config) {
      for (const [key, , domain] of fields) {
        if (
          config[key] &&
          (typeof config[key] !== "string" ||
            !config[key].startsWith(domain + "."))
        )
          throw new Error(key + " needs a " + domain + " entity.");
      }
      if (
        config.fire_above_f !== undefined &&
        !Number.isFinite(config.fire_above_f)
      )
        throw new Error("Enter a number for fire_above_f.");
      this.config = { ...config };
      this.start();
    }
    set hass(value) {
      this.ha = value;
    }
    connectedCallback() {
      this.start();
    }
    disconnectedCallback() {
      this.stop?.();
      this.stop = null;
    }
    getCardSize() {
      return 6;
    }
    getGridOptions() {
      return { columns: 12, rows: "auto", min_columns: 6 };
    }
    start() {
      if (!this.isConnected || !this.config) return;
      this.stop?.();
      this.shadowRoot.innerHTML = MARKUP;
      this.stop = paint(this.shadowRoot, this.config, () => this.ha);
    }
  }

  const MARKUP = `<style>
*{box-sizing:border-box}
:host{display:block;width:100%;height:100%}main{position:relative;aspect-ratio:16/9;container-type:inline-size;margin:0;width:100%;height:100%;overflow:hidden;background:#0b1428;color:#fffbef;font-family:system-ui,sans-serif}
canvas{display:block;width:100%;height:100%;object-fit:cover;object-position:53% center;image-rendering:pixelated}
header{pointer-events:none;position:absolute;inset:0 0 auto;display:flex;align-items:start;justify-content:space-between;padding:3.5cqw 4cqw 10cqw;background:linear-gradient(#080f20ad,transparent);text-shadow:0 2px 6px #081329ad}
time{font-size:min(8.5cqw,13cqw);font-weight:600;letter-spacing:-.055em;line-height:1;font-variant-numeric:tabular-nums}
#ampm{font-size:2.6cqw;font-weight:500;margin-left:.7cqw}#date,#condition{font-size:min(2.45cqw,4cqw);font-weight:500;line-height:1.35;margin-top:.75cqw}
aside{text-align:right;padding-top:.7cqw}
#temp{font-size:min(5.1cqw,8cqw);font-weight:600;line-height:1.08;letter-spacing:-.04em}
#condition{max-width:42cqw}
@container (max-aspect-ratio: 3/2){canvas{object-fit:contain}}
#health{font-size:1.55cqw;margin-top:.45em;font-weight:500}
</style>
<main id="pinewater"><canvas width="384" height="216" aria-label="A-frame cabin by a mountain lake"></canvas>
<header><div><time id="clock"></time><span id="ampm"></span><div id="date"></div></div><aside><div id="temp"></div><div id="condition">Connecting…</div><div id="health"></div></aside></header>
</main>`;
  function paint(root, config, readHost) {
    const $ = (q) => root.querySelector(q),
      c = $("canvas"),
      ctx = c.getContext("2d", { alpha: false }),
      W = c.width,
      H = c.height,
      N = W * H,
      img = ctx.createImageData(W, H),
      out = new Uint32Array(img.data.buffer),
      base = new Uint32Array(N),
      front = new Uint32Array(N),
      waves = new Uint8Array(N),
      pal = new Uint32Array(256);
    let a = base,
      seed = 99,
      rand = () =>
        (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296,
      I = (n) => Math.floor(rand() * n),
      { sin, cos, abs, min, max, round, floor, sqrt } = Math,
      cl = (x) => min(1, max(0, x)),
      mix = (x, y, f) => x + (y - x) * f;
    function rgb(r, g, b) {
      return ((255 << 24) | (b << 16) | (g << 8) | r) >>> 0;
    }
    function col(h) {
      return rgb(h >> 16, (h >> 8) & 255, h & 255);
    }
    function M(x, y, f) {
      f = cl(f);
      return rgb(
        mix(x & 255, y & 255, f),
        mix((x >> 8) & 255, (y >> 8) & 255, f),
        mix((x >> 16) & 255, (y >> 16) & 255, f),
      );
    }
    function dot(x, y, v) {
      x = round(x);
      y = round(y);
      if (x >= 0 && x < W && y >= 0 && y < H) a[y * W + x] = v;
    }
    function box(x, y, w, h, v) {
      x = round(x);
      y = round(y);
      let l = max(0, x),
        r = min(W, x + round(w));
      if (l >= r) return;
      for (let j = max(0, y); j < min(H, y + round(h)); j++)
        a.fill(v, j * W + l, j * W + r);
    }
    function line(x, y, X, Y, v) {
      let n = max(1, abs(X - x), abs(Y - y));
      for (let j = 0; j <= n; j++)
        dot(x + ((X - x) * j) / n, y + ((Y - y) * j) / n, v);
    }
    function oval(x, y, w, h, v) {
      for (let j = -h; j <= h; j++) {
        let b = round(w * sqrt(1 - (j * j) / h / h));
        box(x - b, y + j, b * 2 + 1, 1, v);
      }
    }
    function glow(x, y, r, v, k) {
      for (let j = max(0, y - r); j <= min(y + r, H - 1); j++)
        for (let i = max(0, x - r); i <= min(x + r, W - 1); i++) {
          let d = ((i - x) ** 2 + (j - y) ** 2) / r / r,
            p = j * W + i;
          if (d < 1 && a[p]) a[p] = M(a[p], v, k * (1 - sqrt(d)) ** 2);
        }
    }
    let s = {
        minutes: 1110,
        weather: "Clear",
        fire: false,
        garage: false,
        truck: null,
        sedan: null,
      },
      t = 0,
      dirty = true;
    let night,
      dusk,
      storm,
      winter,
      sky,
      deep,
      sun,
      sx,
      sy,
      ink,
      pine,
      leaf,
      moss,
      snow,
      wood,
      trim,
      roof,
      amber,
      lit,
      blue,
      light;
    function C(day, eve, n) {
      let v = M(M(col(day), col(eve), dusk), col(n), night);
      return M(v, M(col(0x8698ac), col(0x213453), night), storm * 0.2);
    }
    function colors() {
      let h = s.minutes / 60,
        d = abs(12 - h);
      night = cl((d - 6.7) / 1.55);
      dusk = cl((d - 4.1) / 2.2);
      if (solar !== null) {
        night = cl((1 - solar) / 9);
        dusk = cl((16 - solar) / 14);
      }
      storm = s.weather === "Clear" ? 0 : s.weather === "Partial" ? 0.28 : 1;
      winter = s.weather === "Snow";
      sky = [
        C(0x368bcb, 0x46428e, 0x090f2c),
        C(0x83d2ed, 0xc269a2, 0x172d63),
        C(0xffefbe, 0xffac77, 0x396594),
        C(0xfff0cd, 0xffdb8c, 0x78a1be),
      ];
      if (storm)
        sky = sky.map((u, i) =>
          M(
            u,
            M(
              col(winter ? 0x818fa7 : 0x425779),
              col(winter ? 0xe4edf2 : 0xa9b8c1),
              i / 3,
            ),
            storm * (0.78 - night * 0.6),
          ),
        );
      sx = round(161 - 43 * sin((h - 12) * 0.225));
      sy = round(25 + 39 * (d / 6.55) ** 3);
      if (d > 7.45) {
        sy = round(24 + 69 * ((12 - d) / 4.55) ** 2);
        sx = round(136 + 34 * sin((h > 12 ? h - 24 : h) * 0.26));
      } else if (d > 6.55) sy += round((d - 6.55) * 18);
      if (solar !== null) {
        sy =
          night > 0.5
            ? round(76 - 52 * cl((-solar - 4) / 27))
            : round(79 - 56 * cl(solar / 41));
        sx = round(148 - 28 * sin((h - 12) * 0.25));
      }
      sun = M(col(0xfff7bb), col(0xdbf9ff), night);
      ink = C(0x192533, 0x17192f, 0x080d20);
      pine = C(0x114749, 0x1c3041, 0x101e33);
      leaf = C(0x27715c, 0x324553, 0x172e47);
      moss = C(0x77a250, 0x8c694b, 0x274059);
      snow = C(0xf0fcff, 0xffdfce, 0x92b6df);
      wood = C(0x985332, 0x804036, 0x39283b);
      trim = C(0xe3a153, 0xe8824d, 0x715058);
      roof = C(0x425773, 0x46344c, 0x222441);
      blue = C(0x318598, 0x423d72, 0x111c3c);
      amber = col(0xff942f);
      lit = col(0xffed96);
      deep = C(0x11455e, 0x212349, 0x09152d);
      light = C(0xa0eae6, 0xfe9186, 0x5582ba);
    }
    function pineTree(x, y, h, d, b, ice = false) {
      let tip = y - h,
        w = max(1, round(h * 0.025));
      box(x, tip, 1, h, d);
      box(x - w / 2, tip + h * 0.25, w, h * 0.75, d);
      for (let j = 2; j < h * 0.94; j += max(2, floor(h / 24))) {
        let radius = (j * 0.21 + 1) * (0.68 + rand() * 0.48);
        for (let side of [-1, 1]) {
          let L = round(radius * (0.6 + rand() * 0.5)),
            dy = round(L * (0.2 + rand() * 0.45)),
            yy = round(tip + j);
          for (let k = 0; k <= L; k++) {
            let q = yy + round((dy * k) / max(1, L) + sin(k * 0.6) * 0.65),
              u = x + k * side;
            let thick = max(1, round((L - k) * 0.32) + I(3));
            box(u, q, 1, thick, d);
            if (rand() < 0.61) box(u, q - 1, 1, 1 + I(2), b);
            if (ice && rand() < 0.72)
              box(u, q - 2, 1, 1 + I(2), M(snow, b, rand() * 0.45));
            if (k > 1 && rand() < 0.4)
              line(u, q + 1, u + side * (1 + I(3)), q - 1, b);
          }
        }
      }
    }
    // Draw the distant scenery and front shore only when the inputs change.
    function landscape() {
      a = base;
      seed = 137;
      colors();
      let B = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
      for (let y = 0; y < 126; y++) {
        let f = min(2.99, y / 33);
        for (let x = 0; x < W; x++) {
          let z = floor(f * 12 + B[(y % 4) * 4 + (x % 4)] / 16) / 12;
          a[y * W + x] = M(sky[floor(f)], sky[floor(f) + 1], z - floor(f));
        }
      }
      for (let i = 0; i < 160; i++) {
        let x = I(W),
          y = I(74),
          v = M(a[y * W + x], snow, (0.2 + rand() * 0.8) * night * (1 - storm));
        dot(x, y, v);
        if (i % 12 === 0) {
          line(x - 1, y, x + 1, y, v);
          line(x, y - 1, x, y + 1, v);
        }
      }
      if (storm < 0.5) {
        glow(sx, sy, 78, sun, 0.67 * cl((94 - sy) / 25));
        oval(sx, sy, night > 0.5 ? 11 : 15, night > 0.5 ? 11 : 15, sun);
        if (night > 0.5) {
          oval(sx - 3, sy + 4, 3, 2, M(sun, sky[0], 0.1));
          oval(sx + 5, sy - 2, 2, 2, M(sun, sky[0], 0.09));
        }
      }
      for (let i = 0; i < 33; i++) {
        let x = I(430) - 30,
          y = 9 + I(65),
          k = 6 + I(43),
          v = M(sky[round(y / 33)], C(0xfffefa, 0xffb488, 0x47537a), 0.5),
          u = M(v, C(0xefffff, 0x9a5492, 0x101a3c), 0.6);
        for (let j = 0; j < 10; j++) {
          let X = x + I(k),
            Y = y - I(3),
            w = 4 + I(17);
          box(X, Y, w, 1, v);
          if (j % 3 === 0) box(X + 3, Y - 1, w - 5, 1, u);
        }
      }
      if (storm) {
        const cloud = M(sky[0], sky[2], condition === "fog" ? 0.69 : 0.35);
        for (let j = 0; j < 7; j++) {
          let y = 6 + j * 10;
          for (let x = 0; x < W; x++) {
            let top = round(
              y +
                4 * sin(x * 0.057 + j * 6) +
                2 * sin(x * 0.112 + j) +
                sin(x * 0.21 + j * 2),
            );
            let thick = round((4 + 4 * cos(x * 0.039 + j * 17)) * storm);
            if (thick > 0)
              box(x, top, 1, thick, M(sky[min(2, round(y / 36))], cloud, 0.64));
          }
        }
      }
      function range(pts, shadow, face, top) {
        let seg = 0,
          jitter = 0;
        for (let i = 0; i < W; i++) {
          if (i > pts[seg + 1][0]) seg++;
          let [x0, y0] = pts[seg],
            [x1, y1] = pts[seg + 1];
          jitter = jitter * 0.71 + rand() * 2.5 - 1.25;
          let y = round(mix(y0, y1, (i - x0) / (x1 - x0)) + jitter);
          for (let j = y; j < 126; j++) {
            let q = j - y,
              k = i + round(q * 0.65),
              f =
                sin(k * 0.21) +
                0.5 * sin(k * 0.64) +
                0.25 * sin(k * 1.43) +
                rand() * 0.3,
              bright =
                (y1 > y0 ? 1 : -1) * (i + q * 0.8 < 120 ? 1 : -1) +
                f -
                0.034 * q;
            let v = bright > 0.12 ? face : shadow;
            if (y < 68 && q < max(0, (67 - y) * 0.62 + f * 3) && bright > -0.65)
              v = top;
            dot(i, j, M(v, sky[2], cl(q * 0.011) * 0.34));
          }
        }
      }
      range(
        [
          [0, 77],
          [46, 42],
          [88, 81],
          [112, 73],
          [133, 89],
          [188, 39],
          [209, 60],
          [222, 54],
          [267, 88],
          [310, 34],
          [384, 84],
        ],
        C(0x6e95b6, 0x915780, 0x243359),
        C(0xb8ced1, 0xee9280, 0x425982),
        C(0xfff7e5, 0xffd6a3, 0x7290b0),
      );
      range(
        [
          [0, 48],
          [26, 69],
          [39, 61],
          [93, 96],
          [126, 102],
          [167, 80],
          [190, 91],
          [228, 62],
          [290, 91],
          [384, 34],
        ],
        C(0x47799a, 0x544577, 0x162645),
        C(0x83a5b6, 0xa86183, 0x324569),
        C(0xcedeeb, 0xe09591, 0x435876),
      );
      for (let j = 0; j < 3; j++) {
        let v = [
          C(0x54899a, 0x594576, 0x233154),
          C(0x326478, 0x3d385f, 0x192947),
          C(0x245764, 0x282c51, 0x121f39),
        ][j];
        for (let x = 0; x < W; x++) {
          let h = round(
              6 +
                abs(x - 117) * (0.19 - j * 0.045) +
                6 * sin(x * 0.049 + j) +
                3 * sin(x * 0.102) +
                I(7),
            ),
            y = 113 + j * 6;
          box(x, y - h * 0.55, 1, h * 0.55 + 3, v);
          if (x % 2 === 0) pineTree(x, y, h, v, v);
        }
      }
      for (let x = 191; x < 400; x += 4 + I(8))
        pineTree(
          x,
          128,
          28 + I(57) + round((x - 195) * 0.09),
          pine,
          leaf,
          winter,
        );
      for (let x = -5; x < 65; x += 4 + I(5))
        pineTree(
          x,
          126,
          12 + round((65 - x) * 0.78) + I(26),
          pine,
          leaf,
          winter,
        );
      if (condition === "fog")
        for (let y = 56; y < 126; y++)
          for (let x = 0; x < W; x++)
            a[y * W + x] = M(
              a[y * W + x],
              sky[2],
              0.48 + 0.18 * sin(0.23 * y + 0.019 * x),
            );
      for (let y = 126; y < H; y++)
        for (let x = 0; x < W; x++)
          a[y * W + x] = M(blue, deep, (y - 126) / 88);
      waves.fill(0);
      for (let j = 0; j < 3000; j++) {
        let y = 126 + I(90),
          x = I(W),
          l = 1 + I(2 + floor((y - 123) / 12)),
          start = I(16);
        for (let k = 0; k < l && x + k < W; k++)
          waves[y * W + x + k] = 1 + start;
      }
      for (let j = 0; j < 340; j++) {
        let y = 126 + I(90),
          x = sx + round((rand() + rand() - 1) * (13 + (y - 126) * 0.45)),
          l = 1 + I(8),
          start = I(16);
        for (let k = 0; k < l; k++) waves[y * W + x + k] = 17 + start;
      }
      a = front;
      front.fill(0);
      seed = 356;
      shore();
    }
    // Fixed wave indices pick new colors as the palette rotates.
    function water() {
      a = out;
      out.set(base);
      let tick = floor(t * 9);
      for (let i = 0; i < 16; i++) {
        let f = (1 + sin((((i + tick) % 16) * Math.PI) / 8)) * 0.5;
        pal[i + 1] = M(deep, light, 0.26 + 0.67 * f);
        pal[i + 17] = M(light, sun, f);
      }
      for (let y = 126; y < H; y++) {
        let d = y - 126,
          off = round(
            (sin(y * 3.4 + t * 2.3) + sin(y * 0.73 - t * 1.8)) *
              (0.6 + d * 0.032),
          ),
          source = 125 - round(d * 0.91 + sin(y * 1.75 + t * 1.5) * 1.3);
        for (let x = 0; x < W; x++) {
          let idx = y * W + x;
          if (front[idx]) continue;
          let k = waves[idx],
            v = M(
              base[idx],
              base[source * W + max(0, min(W - 1, x + off))],
              0.69 - d * 0.004,
            );
          if (k)
            v = M(
              v,
              pal[k],
              k > 16 && !storm
                ? (0.24 + (0.72 * (pal[k] & 255)) / 255) * cl((95 - sy) / 28)
                : 0.13 + 0.12 * sin(y),
            );
          out[idx] = v;
        }
      }
      for (let i = 0; i < N; i++) if (front[i]) out[i] = front[i];
    }
    function stone(x, y, w, h) {
      oval(x, y, w, h, ink);
      oval(x - 1, y - 1, w - 1, max(1, h - 1), M(roof, leaf, 0.42));
      line(
        x - w + 1,
        y - 1,
        x - 1,
        y - h,
        winter ? snow : M(moss, sky[1], 0.31),
      );
    }
    function bush(x, y, r) {
      for (let j = 0; j < 17; j++) {
        let u = x + I(r * 2) - r,
          v = y - I(max(1, r - abs(x - u) * 0.45));
        oval(u, v, 2 + I(4), 1 + I(3), rand() < 0.52 ? pine : ink);
        for (let k = 0; k < 4; k++)
          box(
            u + I(5) - 3,
            v - I(3),
            1 + I(3),
            1,
            winter
              ? M(snow, leaf, rand() * 0.45)
              : M(leaf, moss, rand() * 0.85),
          );
      }
    }
    function aFrame() {
      const edge = winter ? snow : trim,
        slate = C(0x346369, 0x294053, 0x162339),
        beam = M(ink, wood, 0.27);
      const cedar = M(wood, trim, 0.32),
        glass = M(blue, sky[0], 0.46),
        coal = M(wood, ink, 0.55);
      box(195, 129, 111, 11, ink);
      for (let j = 0; j < 3; j++)
        for (let x = 196 + (j % 2) * 4; x < 301; x += 8)
          box(x, 131 + j * 3, 7, 2, M(ink, roof, 0.35 + sin(x * 3) * 0.24));
      // The long roof plane recedes toward the garage.
      for (let y = 47; y <= 130; y++) {
        let d = round((y - 47) * 0.55),
          x = 240 + d,
          w = 32 - round((y - 47) * 0.13);
        box(x, y, w, 1, slate);
        for (let i = 0; i < w; i++) {
          let u = round((i * 32) / w);
          if (u % 7 < 2)
            dot(x + i, y, u % 7 === 0 ? ink : M(slate, leaf, 0.62));
          if (winter && (u % 7 > 1 || y < 58))
            dot(x + i, y, M(snow, blue, (u % 7) * 0.047));
        }
        if (y < 50) box(x, y, w, 1, edge);
      }
      // Fieldstone chimney
      box(271, 53, 15, 31, ink);
      for (let j = 0; j < 9; j++)
        for (let k = 0; k < 2; k++) {
          let size = j % 2 ? 4 : 8;
          box(
            k ? 273 + size : 272,
            55 + 3 * j,
            k ? 12 - size : size,
            2,
            M(roof, sky[2], 0.12 + 0.1 * sin(j * 16 + k * 7)),
          );
        }
      box(270, 52, 17, 4, ink);
      box(270, 52, 17, 1, edge);
      box(272, 55, 13, 1, wood);
      box(271, 83, 15, 2, ink);
      box(272, 82, 13, 1, M(roof, sky[2], 0.18));
      // Timber gable and divided glass wall
      for (let y = 48; y <= 130; y++) {
        let half = round((y - 48) * 0.55);
        box(240 - half, y, half * 2 + 1, 1, y % 4 ? wood : coal);
        let width = round((y - 64) * 0.55);
        if (width < 0) continue;
        for (let i = -width; i <= width; i++) {
          let x = 240 + i,
            shade = abs(i) / max(width, 1);
          let v = M(glass, pine, (y - 63) / 70);
          const lamp = pane(i, y);
          v = glassLight(
            v,
            lamp,
            0.41 + 0.31 * sin((y - 63) * 0.108) + 0.17 * cos(i * 0.29),
          );
          if (s.fire && i > 9 && y > 110) v = M(v, amber, 0.3);
          if (shade > 0.86) v = M(v, wood, 0.4);
          if (!lamp.level && (x + y * 0.5) % 17 < 2) v = M(v, sky[1], 0.18);
          dot(x, y, v);
        }
      }
      for (let x of [216, 228, 240, 252, 264]) {
        let y = round(62 + abs(x - 240) / 0.55);
        box(x - 1, y, 3, 130 - y, beam);
        box(x - 1, y, 1, 130 - y, wood);
      }
      for (let y of [85, 98, 101, 113]) {
        let w = round((y - 64) * 0.55);
        box(240 - w, y, w * 2 + 1, y === 98 ? 4 : 2, beam);
        box(240 - w, y, w * 2 + 1, 1, wood);
      }
      for (let side of [-1, 1]) {
        for (let k = 0; k < 10; k++)
          line(
            240,
            45 + k * 1.6,
            240 + side * (48 - k * 0.88),
            131,
            k < 2 ? edge : k < 5 ? ink : k < 7 ? cedar : beam,
          );
        line(240, 64, 240 + side * 36, 129, trim);
      }
      // Recessed entry and stone hearth
      box(232, 102, 16, 28, ink);
      box(234, 104, 12, 25, wood);
      opening(236, 106, 8, 5, rooms.hall[0]);
      opening(236, 113, 8, 5, rooms.hall[1]);
      box(236, 123, 8, 5, coal);
      dot(245, 121, lit);
      box(251, 117, 13, 12, coal);
      box(250, 116, 15, 2, trim);
      box(253, 120, 9, 9, ink);
      for (const [x, y, l] of [
        [233, 89, rooms.bed1[0]],
        [246, 80, rooms.bed2[0]],
        [248, 92, rooms.bed2[1]],
        [222, 113, rooms.kitchen[0]],
        [258, 113, rooms.living[0]],
      ]) {
        if (l.level) glow(x, y, 12, l.tint, 0.41 * l.level);
      }
      // Two panes of the side skylight
      for (let j = 0; j < 13; j++) {
        let x = 271 + floor(j * 0.54),
          l = rooms.bath[j < 6 ? 0 : 1];
        box(x, 90 + j, 13, 1, ink);
        if (j > 0 && j !== 6 && j < 12)
          box(x + 2, 90 + j, 9, 1, glassLight(blue, l, 0.4));
      }
      // Wide porch, steps and two low railings
      box(190, 130, 103, 6, ink);
      box(190, 130, 103, 2, cedar);
      box(191, 134, 101, 1, wood);
      for (let left of [192, 253]) {
        for (let x = left; x <= left + 36; x += 4)
          box(x, 121, x === left || x === left + 36 ? 3 : 1, 9, beam);
        box(left - 1, 120, 40, 2, ink);
        box(left - 1, 120, 40, 1, edge);
      }
      for (let j = 0; j < 5; j++) {
        box(231 - j * 2, 130 + j * 3, 19 + j * 4, 3, ink);
        box(231 - j * 2, 130 + j * 3, 19 + j * 4, 1, edge);
      }
      for (let x of [193, 228, 253, 290, 304, 344]) {
        box(x - 1, 114, 3, 6, ink);
        box(x - 2, 114, 5, 1, ink);
        const lamp = rooms.porch[0];
        if (lamp.level) {
          glow(x, 117, 12, lamp.tint, 0.77 * lamp.level);
          box(x - 1, 116, 3, 3, glassLight(ink, lamp, 0.9));
        }
      }
      for (let x of [206, 278]) {
        box(x - 3, 125, 7, 5, wood);
        box(x - 4, 124, 9, 2, trim);
        for (let j = 0; j < 9; j++) {
          let dx = round(j * 0.49);
          box(
            x - dx,
            116 + j,
            dx * 2 + 1,
            1,
            j % 3 === 0 ? (winter ? snow : leaf) : pine,
          );
        }
      }
    }
    function cabin() {
      let ledge = winter ? snow : trim;
      box(209, 129, 139, 11, ink);
      for (let j = 0; j < 3; j++)
        for (let i = 0; i < 17; i++)
          box(
            210 + i * 8 + (j % 2) * 3,
            130 + j * 3,
            7,
            2,
            M(roof, ink, rand() * 0.9),
          );
      // Garage and its roll-up door
      box(298, 108, 48, 28, wood);
      box(307, 112, 36, 25, ink);
      box(310, 114, 30, 22, M(ink, amber, 0.06));
      box(306, 111, 38, 2, trim);
      for (let j = 0; j < (s.garage ? 1 : 6); j++) {
        box(309, 113 + j * 4, 32, 3, M(roof, wood, 0.45));
        box(309, 113 + j * 4, 32, 1, M(trim, roof, 0.6));
      }
      if (s.garage) {
        box(314, 128, 6, 7, wood);
        box(321, 131, 4, 4, trim);
        box(325, 118, 3, 1, lit);
        glow(326, 119, 17, amber, 0.5);
      }
      for (let j = 0; j < 15; j++)
        box(
          294,
          95 + j,
          44 + j,
          1,
          j < 2 ? ledge : j > 12 ? ink : j % 4 === 1 ? ink : roof,
        );
      aFrame();
      for (let i = 0; i < 12 + 37 * 18 + 7; i++) rand();
    }
    function shore() {
      for (let x = 173; x < W; x++) {
        let y = round(149 + (18 * (x - 173)) / 211 + sin(x * 0.06) * 3 + I(3));
        box(x, 130, 1, y - 130, ink);
        box(
          x,
          130,
          1,
          y - 134,
          winter ? M(snow, leaf, 0.22) : M(moss, pine, 0.45 + rand() * 0.15),
        );
        for (let j = 0; j < 9; j++)
          box(
            x,
            131 + I(y - 134),
            1 + I(4),
            1,
            winter ? M(leaf, snow, 0.8) : M(pine, moss, rand()),
          );
      }
      for (let x = 197; x < 400; x += 15)
        pineTree(x, 136, 35 + I(50), ink, pine, winter);
      for (let x of [190, 200, 353, 369, 381])
        pineTree(x, 142, 74 + I(57), ink, pine, winter);
      for (let i = 0; i < 70; i++) {
        let x = 178 + I(206);
        stone(
          x,
          round(147 + (18 * (x - 173)) / 211 + sin(x * 0.06) * 3 + I(3)),
          3 + I(5),
          2 + I(3),
        );
      }
      for (let i = 0; i < 20; i++) {
        let x = 177 + I(42);
        bush(x, 142 + I(6), 3 + I(8));
      }
      for (let i = 0; i < 44; i++) {
        let y = 141 + I(13);
        box(
          248 + (y - 141) * 2 + I(140),
          y,
          3 + I(9),
          1,
          M(winter ? snow : trim, roof, 0.25 + rand() * 0.5),
        );
      }
      cabin();
      for (let i = 0; i < 24; i++) {
        let x = 257 + I(124);
        bush(x, 147 + round((x - 174) * 0.075) + I(3), 2 + I(4));
      }
      for (let x of [205, 273, 289, 353, 376]) bush(x, 138, 5 + I(4));
      // Timber jetty and mooring posts
      for (let j = 0; j < 9; j++) {
        let x = 202 - j * 6,
          y = 145 + j * 2;
        box(x, y, 28, 5, ink);
        box(x, y, 28, 1, winter ? snow : M(trim, wood, 0.48));
        box(x, y + 1, 27, 1, wood);
      }
      for (let [x, y] of [
        [155, 161],
        [180, 161],
        [174, 154],
        [197, 154],
        [216, 148],
      ]) {
        box(x - 1, y - 5, 3, 13, ink);
        box(x - 1, y - 5, 1, 9, wood);
        box(x - 2, y - 6, 5, 2, trim);
      }
      box(154, 149, 3, 5, ink);
      box(153, 148, 5, 1, ink);
      if (rooms.porch[0].level) {
        let l = rooms.porch[0];
        box(154, 150, 3, 3, glassLight(ink, l, 0.9));
        glow(155, 151, 12, l.tint, 0.55 * l.level);
      }
      for (let x of [1, 24, 46])
        pineTree(x, 184, 102 + I(78), ink, pine, winter);
      for (let i = 0; i < 35; i++) {
        let x = I(70);
        stone(x, 183 + round(x * 0.26) + I(7), 4 + I(6), 3 + I(5));
      }
      for (let i = 0; i < 70; i++) {
        let x = I(106),
          y = 175 + round(x * 0.45) + I(23);
        bush(x, y, 5 + I(11));
        bush(383 - x, 177 + round(x * 0.48) + I(22), 6 + I(11));
      }
      for (let i = 0; i < 170; i++) {
        let x = I(103);
        if (rand() < 0.5) x = 383 - x;
        let y = 181 + I(40) + round(min(x, 383 - x) * 0.3);
        line(x, y, x + I(9) - 4, y - 7 - I(6), ink);
        if (!winter && rand() < 0.4)
          box(
            x,
            y - 8,
            2,
            2,
            rand() < 0.5 ? trim : C(0xffe78c, 0xe79095, 0x6884ad),
          );
      }
      for (let x of [0, 383]) pineTree(x, 207, 200, ink, pine, winter);
    }

    // Repaint the moving details on top of the cached landscape.
    // Leftward drift eventually goes negative. Wrap in both directions.
    function wrapX(x) {
      return ((x % 410) + 410) % 410 - 8;
    }
    function animate() {
      water();
      seed = 455;
      for (let y = 150; y < H; y++) {
        let off = round(4 * sin(y * 6 + t * 2) + 3 * cos(y * 0.6 + t * 3)),
          src = round(304 - y + sin(y * 1.3 + t) * 2);
        for (let x = 171; x < W; x++) {
          let p = y * W + x;
          if (front[p]) continue;
          let v = front[src * W + x + off];
          if (v) out[p] = M(out[p], v, 0.61 - 0.004 * (y - 151));
        }
      }
      for (const [x, l] of [
        [155, rooms.porch[0]],
        [219, rooms.kitchen[0]],
        [239, rooms.hall[0]],
        [242, rooms.hall[1]],
        [259, rooms.living[0]],
      ]) {
        for (let j = 0; j < 40; j++) {
          let y = (x === 155 ? 166 : 160) + I(56),
            u = x + round(sin(y * 4 + t * 2) * 4) + I(6) - 3,
            w = 1 + I(5);
          if (l.level && y < H && !front[y * W + u])
            box(
              u,
              y,
              w,
              1,
              M(
                out[y * W + u],
                M(l.tint, lit, j % 4 ? 0 : 0.36),
                (0.3 + 0.33 * sin(t * 3 + y)) * (1 - (y - 158) / 84) * l.level,
              ),
            );
        }
      }
      if (s.fire) {
        for (let j = 0; j < 7; j++) {
          let h = round(3 + 2 * sin(j * 1.4 + t * 9) + 1.3 * cos(j + t * 15));
          box(254 + j, 128 - h, 1, h, amber);
          box(254 + j, 127, 1, 1, lit);
        }
        glow(
          257,
          124,
          14,
          amber,
          0.54 + 0.16 * sin(t * 10) + 0.1 * sin(t * 19),
        );

        for (let i = 0; i < 28; i++) {
          let f = (t * 0.14 + i / 28) % 1,
            x = round(
              278 -
                34 * f * f +
                sin(f * 15 - t * 1.7) * 4 * f +
                cos(i * 11) * 2 * f,
            ),
            y = round(51 - f * 42),
            r = 1 + floor(f * 5);
          for (let u = -r; u <= r; u++)
            for (let j = -r; j <= r; j++) {
              let e = (u * u + j * j) / (r * r + 1);
              if (e > 1 || y + j >= 52) continue;
              let p = (y + j) * W + x + u;
              out[p] = M(out[p], snow, (1 - f) * 0.32 * (1 - e * 0.86));
            }
        }
      }
      // The pickup parks beside the garage. The silver car takes the nearer lane.
      const travel = (at, to) =>
        at + max(-delta * 43, min(delta * 43, to - at));
      truckX = travel(truckX, s.truck ? 316 : 393);
      sedanX = travel(sedanX, s.sedan ? 275 : 393);
      function wheel(x, y) {
        oval(x, y, 4, 4, col(0x0c1021));
        oval(x, y, 2, 2, col(0x566681));
        dot(x, y, col(0xc5ced7));
      }
      function headlight(x, y, moving) {
        box(x, y, 3, 2, moving ? lit : col(0xffcf85));
        if (moving) glow(x + 1, y, 15, lit, 0.66);
      }
      if (truckX < 384) {
        const x = round(truckX),
          y = 143,
          red = M(col(0xe34132), ink, 0.29 * night),
          shine = M(red, lit, 0.3);
        oval(x + 18, y + 2, 21, 2, ink);
        box(x, y - 9, 37, 10, ink);
        box(x + 8, y - 16, 15, 8, ink);
        box(x + 8, y - 16, 15, 2, red);
        box(x + 9, y - 16, 12, 1, shine);
        box(x + 8, y - 14, 14, 5, M(blue, col(0x91bddc), 0.27));
        line(x + 9, y - 15, x + 4, y - 9, red);
        box(x + 15, y - 14, 2, 6, ink);
        box(x + 21, y - 14, 2, 8, red);
        box(x + 23, y - 10, 14, 2, ink);
        box(x, y - 8, 37, 6, red);
        box(x, y - 8, 36, 1, shine);
        box(x + 22, y - 8, 1, 6, M(ink, red, 0.4));
        box(x + 17, y - 6, 3, 1, ink);
        box(x - 1, y - 2, 39, 2, M(ink, snow, 0.52));
        headlight(x, y - 6, truckX > 316);
        box(x + 35, y - 7, 2, 4, col(0xff7652));
        wheel(x + 7, y);
        wheel(x + 29, y);
      }
      if (sedanX < 384) {
        const x = round(sedanX),
          y = 151,
          body = M(col(0xdaecf4), blue, 0.16 + 0.18 * night),
          lower = M(body, blue, 0.44);
        oval(x + 17, y + 2, 19, 2, ink);
        for (let j = 0; j < 7; j++) {
          box(x + 12 - j, y - 13 + j, 12 + j * 2, 1, body);
          if (j > 1)
            box(
              x + 14 - j,
              y - 13 + j,
              8 + j * 2,
              1,
              M(ink, light, 0.42 - j * 0.035),
            );
        }
        box(x + 18, y - 12, 2, 6, body);
        box(x + 3, y - 7, 29, 6, body);
        box(x + 1, y - 6, 33, 5, body);
        box(x, y - 4, 35, 4, lower);
        box(x + 5, y - 7, 24, 1, col(0xeaf8ff));
        box(x + 15, y - 5, 3, 1, roof);
        box(x, y - 1, 35, 1, ink);
        headlight(x + 1, y - 5, sedanX > 275);
        box(x + 32, y - 6, 2, 3, col(0xf05b4e));
        wheel(x + 7, y);
        wheel(x + 27, y);
      }
      let bob = round(sin(t * 2));
      for (let j = 0; j < 5; j++) {
        box(
          128 + j * 2,
          172 + j + bob,
          30 - j * 4,
          1,
          j === 0 ? trim : j === 1 ? wood : ink,
        );
      }
      line(139, 170 + bob, 152, 175 + bob, trim);
      line(157, 172 + bob, 155, 163, ink);
      if (winter || s.weather === "Rain") {
        for (
          let i = 0;
          i < (winter ? 310 : condition === "pouring" ? 675 : 380);
          i++
        ) {
          let speed = winter ? 7 + I(17) : 93 + I(80),
            y = ((I(230) + t * speed) % 230) - 6,
            x = wrapX(
              I(410) - t * speed * 0.21 + sin(t * 1.5 + i) * (winter ? 4 : 0),
            );
          let v = M(
            out[round(y) * W + round(x)] || ink,
            snow,
            0.27 + rand() * (winter ? 0.73 : 0.25),
          );
          if (winter) {
            let k = rand() < 0.19 ? 2 : 1;
            box(x, y, k, k, v);
          } else line(x, y, x - 1, y + 3 + I(3), v);
        }
      } else if (!storm) {
        if ((dusk > 0.45 || night > 0.5) && !s.fire)
          for (let i = 0; i < 33; i++) {
            let x = round(I(380) + sin(t * 0.93 + i) * 5),
              y = round(128 + I(87) + cos(t * 1.4 + i * 5) * 3);
            if (x > 207 && y < 149) continue;
            let f = sin(t * 2.2 + i * 17);
            if (f > 0.12) {
              glow(x, y, 6, lit, f * 0.7);
              dot(x, y, M(leaf, lit, f));
            }
          }
        if (night < 0.6)
          for (let i = 0; i < 4; i++) {
            let x = round((t * 6 + 59 + i * 9) % 454) - 16,
              y = round(46 + sin(t * 0.4 + i) * 4 + (i % 2) * 3),
              j = round(sin(t * 4 + i) * 1.4);
            line(x - 2, y - j, x, y + 1, ink);
            line(x, y + 1, x + 2, y - j, ink);
          }
      }
    }

    // Map drawing positions to optional entity IDs, supplied by the card editor.
    const source = config.weather;
    const sunId = config.sun || DEFAULT_SUN;
    const bindings = {
      bed1: [config.loft_left],
      bed2: [config.loft_right, config.loft_lower || config.loft_right],
      kitchen: [config.ground_left],
      living: [config.ground_right],
      hall: [config.entry, config.entry_lower || config.entry],
      bath: [config.skylight, config.skylight_lower || config.skylight],
      porch: [config.lanterns],
      truck: [config.truck],
      sedan: [config.sedan],
    };
    let rooms = {},
      truckX = null,
      sedanX = null;
    const off = { level: 0, tint: 0 };
    function readRooms(ha, connected) {
      const state = (id) => (connected ? ha.states?.[id] : null);
      let lightMissing = false;
      function bulb(id) {
        if (!id) return off;
        let v = id.startsWith("light.") ? state(id) : null;
        if (v?.state !== "off" && v?.state !== "on") lightMissing = true;
        if (v?.state !== "on") return off;
        const color = v.attributes?.rgb_color,
          b = v.attributes?.brightness;
        const tint =
          Array.isArray(color) &&
          color.length === 3 &&
          color.every(Number.isFinite)
            ? rgb(...color)
            : col(0xffcd77);
        return {
          level: Number.isFinite(b) ? 0.38 + 0.62 * Math.sqrt(cl(b / 255)) : 1,
          tint,
        };
      }
      function present(id) {
        if (!id) return false;
        let value = id.startsWith("person.") ? state(id)?.state : null;
        if (!value || value === "unknown" || value === "unavailable")
          return null;
        return value === "home";
      }
      for (const key of [
        "bed1",
        "bed2",
        "living",
        "kitchen",
        "hall",
        "bath",
        "porch",
      ])
        rooms[key] = bindings[key].map(bulb);
      s.truck = present(bindings.truck[0]);
      s.sedan = present(bindings.sedan[0]);
      if (truckX === null || s.truck === null) truckX = s.truck ? 316 : 393;
      if (sedanX === null || s.sedan === null) sedanX = s.sedan ? 275 : 393;
      const indoor = config.indoor;
      const probe = indoor?.startsWith("sensor.") ? state(indoor) : null;
      const raw = probe?.state,
        unit = probe?.attributes?.unit_of_measurement;
      const reading =
        typeof raw === "string" && raw.trim() !== "" ? Number(raw) : NaN;
      const fahrenheit =
        unit === "°F" ? reading : unit === "°C" ? (reading * 9) / 5 + 32 : NaN;
      s.fire =
        Number.isFinite(fahrenheit) && fahrenheit > (config.fire_above_f ?? 70);
      const issues = [];
      if (indoor && !Number.isFinite(fahrenheit))
        issues.push("Indoor temperature unavailable");
      if (s.truck === null || s.sedan === null)
        issues.push("Presence unavailable");
      if (lightMissing) issues.push("Light data incomplete");
      text("#health", connected ? issues.join(" · ") : "");
    }
    function pane(i, y) {
      if (y < 102) return i < 0 ? rooms.bed1[0] : rooms.bed2[y < 85 ? 0 : 1];
      return i < 0 ? rooms.kitchen[0] : rooms.living[0];
    }
    function glassLight(v, l, f) {
      if (!l?.level) return v;
      return M(v, M(l.tint, col(0xfff2bf), cl(f) * 0.44), l.level);
    }
    function opening(x, y, w, h, l) {
      box(x - 1, y - 1, w + 2, h + 2, ink);
      for (let j = 0; j < h; j++)
        box(x, y + j, w, 1, glassLight(M(blue, pine, j / h), l, (j + 1) / h));
      if (l.level)
        glow(x + floor(w / 2), y + floor(h / 2), 8, l.tint, l.level * 0.34);
    }
    const names = {
      "clear-night": "Clear",
      sunny: "Sunny",
      cloudy: "Cloudy",
      fog: "Fog",
      hail: "Hail",
      lightning: "Thunderstorms",
      "lightning-rainy": "Thunderstorms",
      partlycloudy: "Partly cloudy",
      pouring: "Heavy rain",
      rainy: "Rain",
      snowy: "Snow",
      "snowy-rainy": "Wintry mix",
      windy: "Windy",
      "windy-variant": "Windy and cloudy",
      exceptional: "Severe weather",
    };
    let solar = null,
      condition = "",
      lastKey = "",
      zone,
      fmt,
      calendar,
      delta = 0,
      prev = 0;
    function text(el, value) {
      if ($(el).textContent !== value) $(el).textContent = value;
    }
    function sync() {
      const ha = readHost(),
        connected =
          ha && ha.connected !== false && ha.connection?.connected !== false;
      const entity =
        connected && source?.startsWith("weather.")
          ? ha.states?.[source]
          : null;
      const sunState = connected ? ha.states?.[sunId] : null;
      const z =
        ha?.config?.time_zone ||
        zone ||
        Intl.DateTimeFormat().resolvedOptions().timeZone;
      if (!fmt || zone !== z) {
        zone = z;
        fmt = new Intl.DateTimeFormat("en-US", {
          timeZone: z,
          hourCycle: "h23",
          hour: "2-digit",
          minute: "2-digit",
        });
        calendar = new Intl.DateTimeFormat("en-US", {
          timeZone: z,
          weekday: "long",
          month: "long",
          day: "numeric",
        });
      }
      const now = new Date(),
        [hour, minute] = fmt.format(now).split(":").map(Number);
      text("#clock", (hour % 12 || 12) + ":" + String(minute).padStart(2, "0"));
      text("#ampm", hour >= 12 ? "PM" : "AM");
      text("#date", calendar.format(now));
      s.minutes = hour * 60 + minute;
      const ok = entity && Object.hasOwn(names, entity.state);
      const temp = entity?.attributes?.temperature,
        unit = entity?.attributes?.temperature_unit;
      text(
        "#temp",
        ok && Number.isFinite(temp) ? Math.round(temp) + (unit || "°") : "",
      );
      text(
        "#condition",
        ok
          ? names[entity.state]
          : !connected
            ? "Reconnecting…"
            : source
              ? "Weather unavailable"
              : "",
      );
      if (ok) condition = entity.state;
      s.weather = ["rainy", "pouring", "lightning-rainy", "hail"].includes(
        condition,
      )
        ? "Rain"
        : ["snowy", "snowy-rainy"].includes(condition)
          ? "Snow"
          : [
                "cloudy",
                "fog",
                "windy-variant",
                "lightning",
                "exceptional",
              ].includes(condition)
            ? "Cloudy"
            : condition === "partlycloudy"
              ? "Partial"
              : "Clear";
      if (
        Number.isFinite(sunState?.attributes?.elevation) &&
        ["below_horizon", "above_horizon"].includes(sunState.state)
      )
        solar = sunState.attributes.elevation;
      else solar = null;
      readRooms(ha, connected);

      s.garage = !!(
        connected &&
        config.garage &&
        ha.states?.[config.garage]?.state === "open"
      );
      let key = [
        s.minutes,
        condition,
        solar,
        JSON.stringify(rooms),
        s.fire,
        s.garage,
      ].join("|");
      if (key !== lastKey) {
        lastKey = key;
        dirty = true;
      }
    }
    let animation;
    function frame(now) {
      animation = requestAnimationFrame(frame);
      if (document.hidden || now - prev < 80) return;
      delta = Math.min(0.18, (now - prev) / 1000);
      prev = now;
      t += delta;
      if (dirty) {
        landscape();
        dirty = false;
      }
      animate();
      ctx.putImageData(img, 0, 0);
    }
    sync();
    const interval = setInterval(sync, 1000);
    document.addEventListener("visibilitychange", sync);
    animation = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(animation);
      clearInterval(interval);
      document.removeEventListener("visibilitychange", sync);
    };
  }
  customElements.define("pinewater-editor", PinewaterEditor);
  customElements.define("pinewater-card", PinewaterCard);
  window.customCards = window.customCards || [];
  window.customCards.push({
    type: "pinewater-card",
    name: "Pinewater",
    description:
      "An animated cabin that follows your weather, lights and presence.",
    preview: true,
  });
})();
