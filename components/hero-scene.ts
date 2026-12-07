export function mountHeroScene(
  stage: HTMLElement,
  canvas: HTMLCanvasElement,
  field: HTMLCanvasElement,
) {
  const lightningContext = canvas.getContext("2d");
  if (!lightningContext) return;
  const ctx: CanvasRenderingContext2D = lightningContext;
  const paths = [
    [
      [770, 659],
      [798, 647],
      [805, 632],
      [850, 622],
      [864, 606],
      [892, 608],
      [917, 587],
      [939, 589],
      [957, 571],
      [987, 566],
      [1001, 545],
      [1027, 546],
      [1051, 521],
      [1090, 516],
      [1094, 499],
      [1120, 485],
      [1144, 486],
      [1165, 462],
      [1197, 452],
      [1208, 434],
      [1243, 427],
      [1246, 411],
      [1272, 397],
      [1285, 378],
      [1317, 368],
      [1340, 349],
      [1388, 335],
    ],
    [
      [917, 587],
      [919, 568],
      [934, 553],
      [936, 536],
      [951, 525],
    ],
    [
      [1051, 521],
      [1067, 541],
      [1088, 544],
      [1099, 555],
      [1122, 557],
    ],
    [
      [1165, 462],
      [1165, 445],
      [1184, 433],
      [1190, 419],
      [1212, 407],
    ],
    [
      [1285, 378],
      [1303, 386],
      [1328, 382],
      [1342, 390],
      [1361, 385],
    ],
  ];
  const gradient = ctx.createLinearGradient(770, 659, 1388, 335);
  gradient.addColorStop(0, "transparent");
  gradient.addColorStop(0.27, "#cf78ff");
  gradient.addColorStop(0.55, "#f7e3ff");
  gradient.addColorStop(0.79, "#d792ff");
  gradient.addColorStop(1, "transparent");
  function stroke(
    points: number[][],
    width: number,
    color: string | CanvasGradient,
    shadow: number,
  ) {
    ctx.beginPath();
    ctx.moveTo(points[0][0], points[0][1]);
    for (const point of points.slice(1)) ctx.lineTo(point[0], point[1]);
    ctx.lineWidth = width;
    ctx.strokeStyle = color;
    ctx.shadowBlur = shadow;
    ctx.shadowColor = "#ba57ff";
    ctx.stroke();
  }
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  for (const [i, path] of paths.entries()) {
    stroke(path, i ? 2.4 : 5, "#ae52ed", 22);
    stroke(path, i ? 0.85 : 1.8, gradient, 6);
  }

  const context = field.getContext("2d");
  if (!context) return;
  const brush: CanvasRenderingContext2D = context;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const pointer = { x: 0, y: 0, active: false };
  let width = 0,
    height = 0,
    frame = 0,
    last = 0;
  let tools: {
    x: number;
    y: number;
    dx: number;
    dy: number;
    vx: number;
    vy: number;
    phase: number;
    depth: number;
    kind: number;
  }[] = [];
  const shapes = [
    "M-6 4A3 3 0 1 0-12 4A3 3 0 1 0-6 4M-6 -4A3 3 0 1 0-12 -4A3 3 0 1 0-6 -4M-6 3L12 -5 2 0 12 5 -6 -3",
    "M-13 4V-5H13V-2H-10V4M-7 -2V4M-4 -2V4M-1 -2V4M2 -2V4M5 -2V4M8 -2V4M11 -2V4",
    "M-12 -3Q-13 0-12 3L4 4 8 6H12V-6H8L4 -4ZM7 -4V4M10 -5V5",
    "M-12 0L8 -4 12 -1 9 3ZM-10 0L9 1M4 -3L7 2",
    "M-12 -2H0Q-1 -5 4 -5H10Q13 -5 13 0Q13 5 10 5H4Q-1 5 0 2H-12ZM3 -4V4M6 -4V4M9 -4V4",
  ].map((path) => new Path2D(path));
  function resize() {
    width = stage.clientWidth;
    height = stage.clientHeight;
    const ratio = Math.min(devicePixelRatio, 1.75);
    field.width = Math.round(width * ratio);
    field.height = Math.round(height * ratio);
    brush.setTransform(ratio, 0, 0, ratio, 0, 0);
    let seed = 71;
    const random = () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    const columns = width < 650 ? 8 : 13;
    tools = Array.from({ length: columns * 8 }, (_, i) => ({
      x: (((i % columns) + 0.14 + random() * 0.72) / columns) * width,
      y: ((Math.floor(i / columns) + 0.1 + random() * 0.8) / 8) * height,
      dx: 0,
      dy: 0,
      vx: 0,
      vy: 0,
      phase: random() * 6.28,
      depth: 0.36 + random() * 0.72,
      kind: i % shapes.length,
    }));
    start();
  }
  function draw(ms: number) {
    const t = ms / 1000,
      dt = Math.min(0.032, (ms - last) / 1000) || 0.016;
    last = ms;
    brush.clearRect(0, 0, width, height);
    for (const tool of tools) {
      const { x, y, phase, depth, kind } = tool;
      const moving = !reduced.matches;
      const driftX = moving ? Math.cos(t * 0.53 + phase) * 12 * depth : 0;
      const driftY = moving ? Math.sin(t * 0.66 + phase) * 18 * depth : 0;
      const px = x + driftX + tool.dx,
        py = y + driftY + tool.dy;
      if (moving) {
        const dx = px - pointer.x,
          dy = py - pointer.y,
          d = Math.hypot(dx, dy);
        const radius = width < 650 ? 94 : 150;
        const force = pointer.active
          ? Math.pow(Math.max(0, 1 - d / radius), 1.45) * 7400
          : 0;
        const damping = Math.exp(-7 * dt);
        tool.vx =
          (tool.vx + ((dx / (d || 1)) * force - tool.dx * 13) * dt) * damping;
        tool.vy =
          (tool.vy + ((dy / (d || 1)) * force - tool.dy * 13) * dt) * damping;
        tool.dx += tool.vx * dt;
        tool.dy += tool.vy * dt;
      }
      brush.save();
      brush.translate(px, py);
      brush.rotate(phase + (moving ? t * 0.33 : 0));
      const scale = depth * (width < 650 ? 0.54 : 0.69);
      brush.scale(
        scale *
          (0.65 + 0.35 * Math.abs(Math.cos(phase + (moving ? t * 0.73 : 0)))),
        scale,
      );
      const turn = phase + (moving ? t * 0.73 : 0);
      const shine = 0.45 + 0.46 * Math.sin(turn);
      const highlight = Math.max(0.12, Math.min(0.88, shine));
      brush.globalAlpha = Math.min(1, 0.43 + depth * 0.53);
      brush.lineWidth = 1.65;
      brush.lineCap = "round";
      brush.lineJoin = "round";
      const metal = brush.createLinearGradient(-12, -7, 12, 7);
      metal.addColorStop(0, "#9c9bbc");
      metal.addColorStop(Math.max(0.03, highlight - 0.19), "#292844");
      metal.addColorStop(highlight, "#fff7ff");
      metal.addColorStop(Math.min(0.97, highlight + 0.11), "#a49dcf");
      metal.addColorStop(1, "#665588");
      brush.strokeStyle = "#15132d";
      brush.lineWidth = 2.45;
      brush.stroke(shapes[kind]);
      brush.fillStyle = metal;
      brush.strokeStyle = metal;
      brush.lineWidth = 1.45;
      if (kind >= 2) brush.fill(shapes[kind]);
      brush.stroke(shapes[kind]);
      brush.restore();
    }
    frame = reduced.matches ? 0 : requestAnimationFrame(draw);
  }
  function start() {
    cancelAnimationFrame(frame);
    last = performance.now();
    draw(last);
  }
  const listeners = new AbortController();
  const { signal } = listeners;
  function updatePointer(event: PointerEvent) {
    const rect = stage.getBoundingClientRect();
    pointer.x = event.clientX - rect.left;
    pointer.y = event.clientY - rect.top;
    pointer.active = true;
  }
  document.addEventListener("pointermove", updatePointer, { signal });
  document.addEventListener("pointerdown", updatePointer, { signal });
  function releasePointer() {
    pointer.active = false;
  }
  for (const event of ["pointerup", "pointercancel"]) {
    document.addEventListener(event, releasePointer, { signal });
  }
  document.documentElement.addEventListener("pointerleave", releasePointer, { signal });
  window.addEventListener("blur", releasePointer, { signal });
  reduced.addEventListener("change", resize, { signal });
  addEventListener("resize", resize, { signal });
  resize();
  return () => {
    listeners.abort();
    cancelAnimationFrame(frame);
  };
}
