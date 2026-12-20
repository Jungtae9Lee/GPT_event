// Coordinates are relative to the reveal point. Aspect-independent motifs use
// the short axis, while sets and travelling lights extend to the viewport edge.
const { PI, sin, cos, abs } = Math;
const tau = 2 * PI;
const clamp = (n) => Math.max(0, Math.min(1, n));
const ease = (n) => 1 - (1 - clamp(n)) ** 3;
// Paper, reflected light and line ink for each set. F2 uses the same score keys.
const palettes = {
  useful: ["#ebe5ff", "#ad99ee", "#7258b1"],
  addict: ["#dceeff", "#88b4ff", "#496bb8"],
  launch: ["#ffebd9", "#ffb276", "#bd623d"],
  design: ["#ffe4ef", "#ef9ac5", "#a84881"],
  detail: ["#dbf5ee", "#77d5bf", "#287c77"],
  novel: ["#fff1ca", "#f5c15f", "#ae6923"],
  empathy: ["#ffe6e1", "#fc97a3", "#bb526b"],
  story: ["#f5e4ff", "#cd98ec", "#9053af"],
  talk: ["#dff6ff", "#7fcde6", "#357c9b"],
  twist: ["#e5eaff", "#a19af4", "#5354ae"],
  ax: ["#dcf7f7", "#65ccce", "#237988"],
  time: ["#ffe6d1", "#ffa183", "#ae593d"],
  cache: ["#eaf6d9", "#9fd77f", "#4c8047"],
  hbm: ["#e2edff", "#8ea7ee", "#515ba6"],
  memory: ["#f6e2f2", "#df97cd", "#90488a"],
};
const gold = "#b47a25";
const highlight = "#fff9dc";

function paint(c, w, h, score, t) {
  const [paper, light, ink] = palettes[score.key];
  const a = w / 2,
    b = h / 2,
    r = Math.min(w, h),
    d = Math.hypot(w, h);
  const build = clamp(t / score.strike);
  const open = ease((t - score.strike) / 830);
  const bloom = ease((t - score.chime) / 1050);
  const tail = clamp((t - score.chime) / (score.duration - score.chime));
  const pulse = Math.max(...score.beats.map((at) => (t < at ? 0 : (1 - clamp((t - at) / 320)) ** 2)));
  const hit = Math.exp(-abs(t - score.strike) / 165);
  const stroke = Math.max(1, r / 570);
  function gradient(g, colors) {
    colors.forEach((color, i) => g.addColorStop(i / (colors.length - 1), color));
    return g;
  }
  function linear(x, y, u, v, ...colors) {
    return gradient(c.createLinearGradient(x, y, u, v), colors);
  }
  function glow(x, y, size, color) {
    const g = gradient(c.createRadialGradient(x, y, 0, x, y, size), [color, color.slice(0, 7) + "00"]);
    c.fillStyle = g;
    c.fillRect(x - size, y - size, size * 2, size * 2);
  }
  function path(points, color, size = stroke, fill = false) {
    c.beginPath();
    for (const [x, y] of points) c.lineTo(x, y);
    if (fill) {
      c.fillStyle = color;
      c.fill();
    } else {
      c.lineWidth = size;
      c.strokeStyle = color;
      c.stroke();
    }
  }
  function ring(x, y, radius, color, size = stroke, from = 0, to = tau) {
    c.beginPath();
    c.arc(x, y, radius, from, to);
    c.strokeStyle = color;
    c.lineWidth = size;
    c.stroke();
  }
  function star(x, y, size, color = highlight) {
    path(
      [
        [x, y - size],
        [x + size * 0.13, y - size * 0.12],
        [x + size * 0.78, y],
        [x + size * 0.13, y + size * 0.12],
        [x, y + size],
        [x - size * 0.13, y + size * 0.12],
        [x - size * 0.78, y],
        [x - size * 0.13, y - size * 0.12],
      ],
      color,
      0,
      true,
    );
  }
  const metal = linear(
    -a,
    0,
    a,
    0,
    "#92561b",
    "#fff8c3",
    "#b67923",
    "#fffce2",
    "#eab452",
    "#884925",
    "#ffde8e",
  );
  const silk = linear(0, -b, 0, b, paper, light, "#fffaf3", paper, light);
  const sides = [-1, 1];
  c.save();
  c.translate(a, h * 0.59);
  c.fillStyle = linear(0, -b, 0, b, paper, "#fffdf8", "#fff9eb", paper);
  c.fillRect(-a, -h, w, h * 2);
  // Far proscenium, tracking spots and dust.
  for (const side of sides) {
    glow(side * a * 0.82, -b * 0.62, r * 0.72, light + "70");
    const x = side * a * 0.8,
      focus = side * a * (0.92 * (1 - build) + 0.84 * open);
    for (let i = 0; i < 6; i++) {
      const u = x + side * i * r * 0.013;
      path(
        [
          [u, -h * 0.63],
          [focus + r * (0.39 - i * 0.038), b],
          [focus - r * (0.39 - i * 0.038), b],
        ],
        linear(u, -h * 0.62, focus, b, "#fffdf54a", "#fff2cd13", "#f6d69400"),
        0,
        true,
      );
    }
  }
  for (let i = 0; i < 140; i++) {
    const x = a * sin(i * 77.7),
      y = h * (((i * 0.618) % 1) - 0.61) - r * 0.047 * tail;
    star(x, y, r * (0.0015 + (0.003 * (i % 7)) / 6), i % 4 ? ink + "80" : gold);
  }
  // The primary moving set is different for every category.
  c.save();
  switch (score.key) {
    case "useful": // nested chevrons lock into a check, then spread
      for (let i = 7; i >= 0; i--) {
        const y = h * (0.09 + i * 0.057 + 0.3 * open - 0.14 * build);
        const span = a * (1.24 + open);
        const pts = [
          [-span, y - h * 0.55],
          [-r * 0.06, y],
          [span, y - h * 0.91],
        ];
        path(pts, silk, r * 0.072);
        path(pts, metal, i % 3 ? stroke : stroke * 4);
      }
      break;
    case "addict": // arcade tunnel
      for (let i = 0; i < 12; i++) {
        const f = (i + build * 2) / 14 + 0.47 * open;
        c.strokeStyle = i % 3 ? ink : metal;
        c.lineWidth = i % 3 ? stroke : stroke * 4;
        c.strokeRect(-a * f, -b * f * 1.4, w * f, h * f * 1.4);
        for (const s of sides) {
          c.fillStyle = i % 2 ? gold : light;
          c.fillRect(s * a * f - r * 0.021, -b * f * 1.4, r * 0.042, r * 0.042);
        }
      }
      break;
    case "launch":
      for (let i = -12; i <= 12; i++) {
        const x = (i * a) / 11,
          y = h * (0.38 - 0.65 * build + 0.53 * open * (1 - abs(i) / 12) + 0.045 * (abs(i) % 4));
        path(
          [
            [x, b],
            [x * 0.78, y],
            [x + r * 0.046, b],
          ],
          i % 2 ? silk : metal,
          0,
          true,
        );
        star(x * 0.78, y, r * 0.012);
      }
      break;
    case "design": // orbiting drafting circles
      for (let i = 0; i < 18; i++) {
        const theta = (tau * i) / 18 + build * 0.75 + open * 0.58;
        const x = a * (0.36 + 0.51 * open) * cos(theta),
          y = b * (0.56 + 0.34 * open) * sin(theta);
        ring(
          x,
          y,
          r * (0.22 + 0.11 * (1 - build)),
          i % 3 ? ink : metal,
          i % 3 ? stroke : 4 * stroke,
        );
        star(x, y, r * 0.015);
      }
      break;
    case "detail":
      for (let i = 0; i < 10; i++) {
        c.save();
        c.rotate((i * tau) / 10 + build * 0.54 + open * 0.64);
        const x = r * 0.16 * (1 - build) + open * a * 0.71;
        const blade = [
          [x, 0],
          [x + d * 0.33, -d * 0.31],
          [x + d, 0],
          [x + d, d * 0.72],
          [x, d * 0.726],
        ];
        path(
          blade,
          linear(x, 0, x + r * 0.4, r * 0.14, light, paper, "#fffffa", paper),
          0,
          true,
        );
        path(blade, metal, stroke * 2);
        c.restore();
      }
      ring(0, 0, r * (0.12 + 0.28 * build + 0.29 * open), metal, stroke * 3);
      break;
    case "novel":
      c.rotate(0.31 * build + 0.55 * open);
      for (let i = 0; i < 32; i++) {
        c.rotate(tau / 32);
        const x = r * (0.35 - 0.3 * build + 0.4 * open);
        path(
          [
            [x, 0],
            [d, -r * 0.2],
            [d, r * 0.2],
          ],
          i % 3 ? silk : metal,
          0,
          true,
        );
      }
      break;
    case "empathy":
      for (let j = 0; j < 9; j++) {
        const scale = (0.5 + j * 0.13 + 0.9 * open - 0.33 * build) * r;
        const pts = Array.from({ length: 121 }, (_, i) => {
          const v = (i * tau) / 120;
          return [
            scale * 0.48 * sin(v) ** 3,
            -scale * 0.03 * (13 * cos(v) - 5 * cos(v * 2) - 2 * cos(v * 3) - cos(v * 4)),
          ];
        });
        path(pts, j % 3 ? ink : metal, j % 3 ? stroke : stroke * 4);
      }
      break;
    case "story":
      for (const side of sides)
        for (let i = 0; i <= 10; i++) {
          const x = side * a * (0.27 * (1 - build) + 0.39 * open + i * 0.045),
            u = side * a * (0.33 + i * 0.085 + 0.24 * open);
          const y = b * (0.68 - i * 0.1 + 0.65 * (1 - build));
          c.beginPath();
          c.moveTo(x, b);
          c.bezierCurveTo(x, y - b, u, y - b * 0.3, u, -h);
          c.lineTo(side * w, -h);
          c.lineTo(side * w, b);
          c.fillStyle = linear(x, 0, u, 0, light, "#fffdf7", paper);
          c.fill();
          c.strokeStyle = metal;
          c.lineWidth = i % 4 ? stroke : stroke * 4;
          c.stroke();
        }
      break;
    case "talk":
      for (let i = -36; i <= 36; i++) {
        const x = (i * w) / 72,
          v = 0.5 + 0.5 * cos(i * 0.54 - 8 * build + 4 * open);
        const size =
          h *
          (0.025 + 0.4 * v * (0.6 + 0.4 * sin(i * 1.3 + 5 * build))) *
          (1 - open * 0.85 * cos(i / 23));
        path(
          [
            [x, -size],
            [x, size],
          ],
          i % 3 ? metal : silk,
          w / 112,
        );
      }
      break;
    case "twist":
      for (let i = -5; i <= 5; i++) {
        const x = (i * w) / 10,
          angle = PI * (0.08 + build * 0.55 + i * 0.055 + 0.86 * open);
        const u = w * 0.055 * cos(angle),
          v = b * 0.38 * sin(angle);
        const pts = [
          [x - u, -h],
          [x + u, -h],
          [x + u, b * 0.71 + v],
          [x - u, b * 0.71 - v],
          [x - u, -h],
        ];
        path(
          pts,
          linear(x - u, 0, x + u, 0, paper, u > 0 ? light : "#f5bc6d", "#fffdf6"),
          0,
          true,
        );
        path(pts, metal);
      }
      break;
    case "ax":
      for (const s of sides)
        for (let i = 0; i < 9; i++) {
          const x = s * a * (0.65 * (1 - build) + 0.74 * open + 0.053 * i);
          const pts = [
            [x - a * 0.38, -b * 1.3],
            [x + a * 0.38, b],
          ];
          path(pts, silk, r * 0.072);
          path(pts, metal, i % 3 ? stroke : stroke * 4);
          c.scale(-1, 1);
        }
      break;
    case "time":
      for (let i = 0; i < 60; i++) {
        c.rotate(tau / 60);
        const x = r * (0.22 + 0.17 * open + 0.15 * (1 - build));
        path(
          [
            [x, 0],
            [x + r * (i % 5 ? 0.08 : 0.21), 0],
          ],
          metal,
          i % 5 ? stroke : stroke * 6,
        );
      }
      c.scale(1 + open, 1 + open);
      c.rotate(build * 4 + open * 2);
      path(
        [
          [0, -r * 0.42],
          [0, 0],
          [r * 0.23, 0],
        ],
        metal,
        stroke * 7,
      );
      break;
    case "cache":
      for (let i = -10; i <= 10; i++)
        for (let j = -6; j <= 6; j++) {
          const u = w / 20,
            v = h / 12,
            f = (1 - build) ** 1.6 + open * 1.18;
          // Fade the grid behind the copy, especially on portrait screens.
          c.globalAlpha = 0.12 + 0.88 * clamp((abs(i + 0.5) - (w < 600 ? 6 : 3)) / 3);
          c.strokeStyle = ink + "70";
          c.lineWidth = 1;
          c.strokeRect(i * u, j * v, u, v);
          const x = (i + 0.5) * u * f,
            y = (j + 0.5) * v * f;
          c.fillStyle = (i + j) % 3 ? ink + "d0" : metal;
          c.fillRect(x - u * 0.3 * f, y - v * 0.3 * f, u * 0.6 * f, v * 0.6 * f);
        }
      break;
    case "hbm":
      for (let j = -8; j <= 8; j++) {
        const p = [];
        for (let i = 0; i <= 100; i++) {
          const u = i / 100;
          const offset = (1 - build) * sin(j * 33) * h * 0.62;
          if ((u - 0.5) * (j % 2 ? 1 : -1) > -0.34 * (1 - build) * (1 + 0.55 * sin(j * 37)) + 0.5 * open)
            continue;
          const y =
            h *
              (0.18 * sin(tau * u + 0.4 * open) +
                j * (0.016 * (1 - build) + 0.022 * open) * sin(PI * u * 2) ** 2 +
                0.25 * open) +
            offset;
          p.push([(u - 0.5) * w, y]);
        }
        if (!p.length) continue;
        path(p, j % 3 ? ink : metal, j % 3 ? stroke * 1.7 : stroke * 4);
        const [x, y] = j % 2 ? p.at(-1) : p[0];
        star(x, y, r * 0.024);
      }
      if (build === 1) {
        const stream = Array.from({ length: 121 }, (_, i) => [
          (i / 120 - 0.5) * w,
          h * (0.18 * sin((tau * i) / 120 + 0.4 * open) + 0.25 * open),
        ]);
        path(stream, metal, stroke * 6);
        path(stream, highlight, stroke * 2);
        for (const s of sides) {
          const [x, y] = stream[60 + s * Math.round(57 * open)];
          glow(x, y, r * 0.12, "#ebb037ad");
          star(x, y, r * 0.045);
        }
      }
      break;
    case "memory":
      for (const s of sides) {
        const chain = [];
        for (let i = 0; i < 12; i++) {
          const x = s * a * (0.76 + 0.18 * sin(35 * i + s)) * (1 - 0.98 * build + 0.98 * open);
          const y = b * (i / 6 - 1 + 0.13 * cos(i * 5)) * (1 - 0.95 * build + 0.95 * open);
          chain.push([x, y]);
          glow(x, y, r * 0.08, light + "88");
          star(x, y, r * (0.018 + 0.02 * (i % 3 === 0)), i % 3 ? gold : ink);
        }
        path(chain, metal);
      }
      break;
  }
  c.restore();
  // Opal light under the title and winner. No decorative layer covers text.
  c.save();
  c.scale(w / r, h / r);
  glow(0, -r * 0.3, r * 0.51, "#fffdf7ff");
  glow(0, -r * 0.3, r * 0.4, "#fffdf7ff");
  if (open) {
    c.globalAlpha = clamp(open * 2);
    glow(0, 0, r * 0.48, "#fffcf5ff");
    glow(0, 0, r * 0.38, "#fffdfaff");
  }
  c.restore();
  if (hit > 0.005 || !open) {
    glow(0, 0, r * (0.08 + 0.26 * hit), "#ffa629bb");
    star(0, 0, r * (0.026 + 0.082 * hit));
    path(
      [
        [-a * hit, 0],
        [a * hit, 0],
      ],
      linear(-a, 0, a, 0, "#ffdc8900", highlight, "#ffdc8900"),
      stroke * hit,
    );
  }
  // Foreground gilded twists unfurl on the bell response.
  if (bloom)
    for (const side of sides) {
      const edge = [],
        back = [];
      for (let i = 0; i <= 80; i++) {
        const u = i / 80;
        const x = side * a * (0.04 + u * 1.16);
        const y = h * (0.55 - bloom * (0.27 + 0.79 * u ** 3) + 0.1 * sin(u * 5 + tail * 2));
        const width = r * 0.068 * sin(u * 9 - 4 * tail) * u * (1 + 0.35 * pulse);
        edge.push([x, y - width]);
        back.unshift([x, y + width]);
      }
      path([...edge, ...back], metal, 0, true);
      path(edge, highlight, stroke);
      for (let i = 1; i <= 4; i++)
        path(
          edge.map(([x, y], k) => [x, y + i * r * 0.013 * (k / 80)]),
          "#b3772388",
          stroke * 0.65,
        );
      for (let i = 0; i < 44; i++) {
        const start = score.beats[i % score.beats.length];
        const f = clamp((t - start) / 1410),
          flight = ease(f);
        if (!f || f === 1) continue;
        const x = side * a * (0.16 + (0.44 + 0.5 * abs(sin(i * 17))) * flight);
        const y = h * ((0.21 - (0.99 * ((i * 17) % 43)) / 43) * flight + 0.36 * f * f);
        const size = r * (0.007 + (0.011 * (i % 5)) / 4) * sin(PI * f);
        c.save();
        c.translate(x, y);
        c.rotate(side * (i + f * 6));
        if (i % 4) {
          c.scale(cos(f * 9 + i), 1);
          path(
            [
              [-size * 0.55, -size],
              [size * 0.55, -size],
              [size * 0.4, size],
              [-size * 0.6, size],
            ],
            linear(0, -size, 0, size, "#b56623", "#fffedc", "#f4b442"),
            0,
            true,
          );
        } else star(0, 0, size * 1.8);
        c.restore();
      }
    }
  c.restore();
}

export function lightStage(card, key) {
  const [paper, light] = palettes[key];
  card.style.background = `radial-gradient(ellipse at center, #fffdf9 25%, ${paper} 82%, ${light})`;
}

export function reveal(card, score, epoch) {
  const canvas = card.querySelector("canvas");
  const c = canvas.getContext("2d");
  const winner = card.querySelector(".recipient");
  const work = card.querySelector(".work");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  let frame,
    done = reduced.matches;
  function draw() {
    const t = done ? score.duration : Math.max(0, performance.now() - epoch);
    done = t >= score.duration;
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (c && w && h && (!reduced.matches || done || !canvas.width)) {
      const scale = Math.min(devicePixelRatio, 1920 / w, 1440 / h);
      const width = Math.round(w * scale),
        height = Math.round(h * scale);
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
        c.setTransform(width / w, 0, 0, height / h, 0, 0);
      }
      paint(c, w, h, score, reduced.matches ? score.duration : t);
    }
    if (t >= score.strike) {
      if (winner.classList.contains("waiting")) {
        card.querySelector(".announce").textContent = winner.querySelector("strong").textContent;
        winner.classList.remove("waiting");
      }
      winner.style.clipPath = reduced.matches
        ? "none"
        : "inset(0 " + 50 * (1 - ease((t - score.strike + 12) / 320)) + "%)";
    }
    if (work && t >= score.chime) {
      if (work.classList.contains("waiting")) {
        card.querySelector(".announce").textContent = work.textContent;
        work.classList.remove("waiting");
      }
      work.style.opacity = reduced.matches ? 1 : ease((t - score.chime) / 500);
    }
    if (!done) frame = requestAnimationFrame(draw);
  }

  canvas.width = 0;
  draw();
  const resize = new ResizeObserver(() => {
    if (done) draw();
  });
  resize.observe(canvas);
  return (finish) => {
    cancelAnimationFrame(frame);
    if (finish) {
      done = true;
      draw();
    } else resize.disconnect();
  };
}
