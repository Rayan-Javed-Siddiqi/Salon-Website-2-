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
  const pointer = {
    x: 0,
    y: 0,
    targetX: 0,
    targetY: 0,
    strength: 0,
    active: false,
  };
  const shapes = [
    "M-6 4A3 3 0 1 0-12 4A3 3 0 1 0-6 4M-6 -4A3 3 0 1 0-12 -4A3 3 0 1 0-6 -4M-6 3L12 -5 2 0 12 5 -6 -3",
    "M-13 4V-5H13V-2H-10V4M-7 -2V4M-4 -2V4M-1 -2V4M2 -2V4M5 -2V4M8 -2V4M11 -2V4",
    "M-12 -3Q-13 0-12 3L4 4 8 6H12V-6H8L4 -4ZM7 -4V4M10 -5V5",
    "M-12 0L8 -4 12 -1 9 3ZM-10 0L9 1M4 -3L7 2",
    "M-12 -2H0Q-1 -5 4 -5H10Q13 -5 13 0Q13 5 10 5H4Q-1 5 0 2H-12ZM3 -4V4M6 -4V4M9 -4V4",
  ].map((path) => new Path2D(path));

  // Prepaint different angles of the metallic highlight, so frames only draw images.
  const sprites = shapes.map((shape, kind) =>
    Array.from({ length: 12 }, (_, index) => {
      const sprite = document.createElement("canvas");
      sprite.width = 120;
      sprite.height = 72;
      const paint = sprite.getContext("2d");
      if (!paint) return sprite;
      paint.setTransform(4, 0, 0, 4, 60, 36);
      paint.lineJoin = "round";
      paint.lineCap = "round";
      paint.strokeStyle = "#171b41";
      paint.lineWidth = 2.15;
      paint.stroke(shape);

      const light = 0.15 + (index / 11) * 0.7;
      const metal = paint.createLinearGradient(-12, -6, 12, 6);
      metal.addColorStop(0, "#5c5881");
      metal.addColorStop(light - 0.1, "#777db0");
      metal.addColorStop(light, "#fff4ff");
      metal.addColorStop(light + 0.08, "#adbaff");
      metal.addColorStop(1, "#44426c");
      paint.fillStyle = metal;
      paint.strokeStyle = metal;
      paint.lineWidth = 1.35;
      if (kind >= 2) paint.fill(shape);
      paint.stroke(shape);
      return sprite;
    }),
  );

  let width = 0;
  let height = 0;
  let frame = 0;
  let last = 0;
  let elapsed = 0;
  let compact = false;
  let tools: {
    x: number;
    y: number;
    dx: number;
    dy: number;
    vx: number;
    vy: number;
    phase: number;
    depth: number;
    rate: number;
    kind: number;
  }[] = [];

  function resize() {
    width = stage.clientWidth;
    height = stage.clientHeight;
    compact = width < 650;
    const ratio = Math.min(devicePixelRatio, compact ? 1.25 : 1.65);
    field.width = Math.round(width * ratio);
    field.height = Math.round(height * ratio);
    brush.setTransform(ratio, 0, 0, ratio, 0, 0);
    let seed = 71;
    const random = () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    const columns = compact ? 8 : 13;
    const rows = compact ? 7 : 8;
    tools = Array.from({ length: columns * rows }, (_, index) => ({
      x: (((index % columns) + 0.16 + random() * 0.68) / columns) * width,
      y:
        ((Math.floor(index / columns) + 0.13 + random() * 0.74) / rows) *
        height,
      dx: 0,
      dy: 0,
      vx: 0,
      vy: 0,
      phase: random() * Math.PI * 2,
      depth: 0.35 + random() * 0.68,
      rate: 0.21 + random() * 0.32,
      kind: index % shapes.length,
    })).sort((left, right) => left.depth - right.depth);
    restart();
  }

  function draw(now: number) {
    const motion = !reduced.matches;
    const interval = now - last;
    if (motion && compact && interval < 30 && frame) {
      frame = requestAnimationFrame(draw);
      return;
    }
    const dt = motion ? Math.min(0.05, Math.max(0, interval) / 1000) : 0;
    last = now;
    elapsed += dt;
    const follow = 1 - Math.exp(-14 * dt);
    pointer.x += (pointer.targetX - pointer.x) * follow;
    pointer.y += (pointer.targetY - pointer.y) * follow;
    pointer.strength += (Number(pointer.active) - pointer.strength) * follow;

    brush.clearRect(0, 0, width, height);
    const radius = compact ? 106 : 172;
    const steps = Math.max(1, Math.ceil(dt / (1 / 100)));
    const step = dt / steps;
    const damping = Math.exp(-7.5 * step);

    for (const tool of tools) {
      const { phase, depth, rate, kind } = tool;
      const wave = elapsed * rate;
      const parallax = motion ? pointer.strength * depth * depth : 0;
      const homeX =
        tool.x +
        (motion ? Math.cos(wave + phase) * (5 + 13 * depth) : 0) -
        (pointer.x / (width || 1) - 0.5) * 14 * parallax;
      const homeY =
        tool.y +
        (motion ? Math.sin(wave * 1.16 + phase) * (8 + 16 * depth) : 0) -
        (pointer.y / (height || 1) - 0.5) * 10 * parallax;

      if (motion) {
        // The pointer shifts each tool's spring target. The spring itself stays continuous.
        const x = homeX - pointer.x;
        const y = homeY - pointer.y;
        const distance = Math.hypot(x, y);
        const falloff = Math.max(0, 1 - distance / radius);
        const reach =
          falloff *
          falloff *
          (3 - 2 * falloff) *
          pointer.strength *
          (33 + depth * 68);
        const targetX = reach * (distance > 2 ? x / distance : Math.cos(phase));
        const targetY = reach * (distance > 2 ? y / distance : Math.sin(phase));
        for (let index = 0; index < steps; index++) {
          tool.vx = (tool.vx + (targetX - tool.dx) * 32 * step) * damping;
          tool.vy = (tool.vy + (targetY - tool.dy) * 32 * step) * damping;
          tool.dx += tool.vx * step;
          tool.dy += tool.vy * step;
        }
      }

      const tilt = phase + wave * 1.3;
      const light = Math.round((Math.sin(tilt) * 0.5 + 0.5) * 11);
      const scale = (compact ? 0.49 : 0.66) * (0.26 + depth * 0.82);
      const projectedWidth =
        30 * scale * (0.48 + 0.52 * Math.abs(Math.cos(tilt)));
      const projectedHeight = 18 * scale;
      brush.save();
      brush.globalAlpha = 0.23 + depth * 0.63;
      brush.translate(homeX + tool.dx, homeY + tool.dy);
      brush.rotate(
        phase + Math.sin(wave * 0.7 + phase) * 0.36 + tool.vx * 0.0014,
      );
      brush.drawImage(
        sprites[kind][light],
        -projectedWidth / 2,
        -projectedHeight / 2,
        projectedWidth,
        projectedHeight,
      );
      brush.restore();
    }
    frame = motion && !document.hidden ? requestAnimationFrame(draw) : 0;
  }

  function restart() {
    cancelAnimationFrame(frame);
    frame = 0;
    last = performance.now();
    draw(last);
  }

  const listeners = new AbortController();
  const { signal } = listeners;
  function updatePointer(event: PointerEvent) {
    if (
      reduced.matches ||
      (event.pointerType === "touch" && event.type === "pointermove")
    )
      return;
    if (!pointer.active && pointer.strength < 0.05) {
      pointer.x = event.clientX;
      pointer.y = event.clientY;
    }
    pointer.targetX = event.clientX;
    pointer.targetY = event.clientY;
    pointer.active = true;
  }
  function releasePointer() {
    pointer.active = false;
  }
  function onVisibilityChange() {
    if (document.hidden) releasePointer();
    restart();
  }

  document.addEventListener("pointermove", updatePointer, {
    passive: true,
    signal,
  });
  document.addEventListener("pointerdown", updatePointer, {
    passive: true,
    signal,
  });
  document.addEventListener(
    "pointerup",
    (event) => {
      if (event.pointerType === "touch") releasePointer();
    },
    { signal },
  );
  document.addEventListener("pointercancel", releasePointer, { signal });
  document.documentElement.addEventListener("pointerleave", releasePointer, {
    signal,
  });
  document.addEventListener("visibilitychange", onVisibilityChange, { signal });
  window.addEventListener("blur", releasePointer, { signal });
  reduced.addEventListener("change", resize, { signal });
  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(stage);
  resize();

  return () => {
    listeners.abort();
    resizeObserver.disconnect();
    cancelAnimationFrame(frame);
  };
}
