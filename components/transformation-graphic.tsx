import { motion, useReducedMotion } from 'motion/react';
import { useEffect, useRef } from 'react';

type Point = {
  x: number;
  y: number;
};

type Spark = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
};

type OutputShape = {
  x: number;
  y: number;
  size: number;
  rotation: number;
  type: 'circle' | 'square' | 'hexagon' | 'triangle';
  color: string;
  phase: number;
};

function easeInOutCubic(t: number) {
  const clamped = Math.max(0, Math.min(1, t));

  return clamped < 0.5
    ? 4 * clamped * clamped * clamped
    : 1 - Math.pow(-2 * clamped + 2, 3) / 2;
}

function easeOutCubic(t: number) {
  const clamped = Math.max(0, Math.min(1, t));
  return 1 - Math.pow(1 - clamped, 3);
}

function easeOutBack(t: number) {
  const clamped = Math.max(0, Math.min(1, t));
  const c1 = 1.70158;
  const c3 = c1 + 1;

  return 1 + c3 * Math.pow(clamped - 1, 3) + c1 * Math.pow(clamped - 1, 2);
}

function quadraticPoint(p0: Point, p1: Point, p2: Point, t: number): Point {
  const mt = 1 - t;

  return {
    x: mt * mt * p0.x + 2 * mt * t * p1.x + t * t * p2.x,
    y: mt * mt * p0.y + 2 * mt * t * p1.y + t * t * p2.y,
  };
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number
) {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + width - radius, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + radius);
  ctx.lineTo(x + width, y + height - radius);
  ctx.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
  ctx.lineTo(x + radius, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

export function TransformationGraphic() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const prefersReducedMotion = useReducedMotion();

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) return;

    const TAU = Math.PI * 2;

    let animationFrame = 0;
    let width = 800;
    let height = 256;
    let dpr = 1;

    const startTime = performance.now();
    let lastNow = startTime;
    let lastBurstCycle = -1;

    const sparks: Spark[] = [];

    const palette = {
      blue: '#2d408f',
      slate: '#4e647d',
      taupe: '#9e948b',
      soft: '#d7d0c7',
    };

    const outputShapes: OutputShape[] = [
      {
        x: 112,
        y: -54,
        size: 27,
        rotation: 0,
        type: 'circle',
        color: '45, 64, 143',
        phase: 0.2,
      },
      {
        x: 66,
        y: 35,
        size: 37,
        rotation: 0.3,
        type: 'square',
        color: '78, 100, 125',
        phase: 1.3,
      },
      {
        x: 152,
        y: 36,
        size: 30,
        rotation: 0.7,
        type: 'hexagon',
        color: '158, 148, 139',
        phase: 2.1,
      },
      {
        x: 195,
        y: -30,
        size: 24,
        rotation: -0.2,
        type: 'triangle',
        color: '215, 208, 199',
        phase: 2.8,
      },
    ];

    const lanes = [
      { offset: -34, bend: -56, phase: 0.0, color: '45, 64, 143' },
      { offset: -12, bend: -18, phase: 0.18, color: '158, 148, 139' },
      { offset: 12, bend: 22, phase: 0.36, color: '78, 100, 125' },
      { offset: 34, bend: 58, phase: 0.54, color: '215, 208, 199' },
    ];

    const backgroundDust = Array.from({ length: 54 }, (_, index) => ({
      angle: (index * TAU) / 54,
      radius: 64 + (index % 10) * 17,
      speed: 0.014 + (index % 7) * 0.005,
      size: 0.75 + (index % 4) * 0.22,
      phase: index * 0.49,
    }));

    const resize = () => {
      const rect = canvas.parentElement?.getBoundingClientRect();

      width = Math.max(1, rect?.width ?? 800);
      height = Math.max(1, rect?.height ?? 256);
      dpr = Math.min(window.devicePixelRatio || 1, 2);

      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const emitAssemblyBurst = (x: number, y: number, unit: number) => {
      const colors = [
        '45, 64, 143',
        '78, 100, 125',
        '158, 148, 139',
        '215, 208, 199',
      ];

      for (let i = 0; i < 34; i++) {
        const angle = Math.random() * TAU;
        const speed = 0.7 + Math.random() * 2.3;
        const life = 0.48 + Math.random() * 0.55;

        sparks.push({
          x,
          y,
          vx: Math.cos(angle) * speed * unit,
          vy: Math.sin(angle) * speed * unit,
          life,
          maxLife: life,
          size: (0.9 + Math.random() * 1.9) * unit,
          color: colors[Math.floor(Math.random() * colors.length)],
        });
      }
    };

    const drawGlowDot = (
      x: number,
      y: number,
      radius: number,
      color: string,
      alpha: number
    ) => {
      const glow = ctx.createRadialGradient(x, y, 0, x, y, radius * 6);
      glow.addColorStop(0, `rgba(${color}, ${alpha})`);
      glow.addColorStop(1, `rgba(${color}, 0)`);

      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(x, y, radius * 6, 0, TAU);
      ctx.fill();

      ctx.fillStyle = `rgba(${color}, ${Math.min(1, alpha + 0.18)})`;
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, TAU);
      ctx.fill();
    };

    const drawDocument = (
  x: number,
  y: number,
  unit: number,
  t: number,
  dissolveProgress: number
) => {
  // Keep the document fully readable at all times
  const alpha = 1;
  const jitter = Math.sin(t * 2.4) * 0.35 * unit * dissolveProgress;

  ctx.save();
  ctx.translate(x + jitter, y);

  // Document glow
  const docGlow = ctx.createRadialGradient(0, 0, 0, 0, 0, 92 * unit);
  docGlow.addColorStop(0, 'rgba(45, 64, 143, 0.16)');
  docGlow.addColorStop(1, 'rgba(45, 64, 143, 0)');

  ctx.fillStyle = docGlow;
  ctx.beginPath();
  ctx.arc(0, 0, 92 * unit, 0, TAU);
  ctx.fill();

  // Page body
  drawRoundedRect(ctx, -58 * unit, -50 * unit, 116 * unit, 100 * unit, 6 * unit);
  ctx.fillStyle = 'rgba(10, 16, 36, 0.18)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(45, 64, 143, 0.92)';
  ctx.lineWidth = 2.8 * unit;
  ctx.stroke();

  // Header band
  drawRoundedRect(ctx, -50 * unit, -41 * unit, 88 * unit, 23 * unit, 4 * unit);
  ctx.fillStyle = 'rgba(45, 64, 143, 0.68)';
  ctx.fill();

  ctx.strokeStyle = 'rgba(215, 208, 199, 0.30)';
  ctx.lineWidth = 1 * unit;
  ctx.stroke();

  // Folded corner
  ctx.beginPath();
  ctx.moveTo(34 * unit, -50 * unit);
  ctx.lineTo(58 * unit, -26 * unit);
  ctx.lineTo(34 * unit, -26 * unit);
  ctx.closePath();
  ctx.strokeStyle = 'rgba(215, 208, 199, 0.42)';
  ctx.lineWidth = 1.4 * unit;
  ctx.stroke();

  // BIG readable title
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.font = `700 ${15 * unit}px Arial, Helvetica, sans-serif`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';

  ctx.lineWidth = 3.2 * unit;
  ctx.strokeStyle = 'rgba(10, 16, 36, 0.78)';
  ctx.strokeText('AGENDA', -42 * unit, -29 * unit);

  ctx.fillStyle = 'rgba(245, 240, 232, 0.98)';
  ctx.fillText('AGENDA', -42 * unit, -29 * unit);

  ctx.font = `600 ${5.8 * unit}px Arial, Helvetica, sans-serif`;
  ctx.fillStyle = 'rgba(215, 208, 199, 0.84)';
  ctx.fillText('RUN OF SHOW', -42 * unit, -13 * unit);
  ctx.restore();

  // Divider
  ctx.beginPath();
  ctx.moveTo(-42 * unit, -3 * unit);
  ctx.lineTo(40 * unit, -3 * unit);
  ctx.strokeStyle = 'rgba(158, 148, 139, 0.52)';
  ctx.lineWidth = 1.2 * unit;
  ctx.lineCap = 'round';
  ctx.stroke();

  // Agenda rows
  const rows = [
    { time: '9:00', width: 44 },
    { time: '9:15', width: 57 },
    { time: '9:45', width: 48 },
    { time: '10:30', width: 54 },
  ];

  rows.forEach((row, i) => {
    const rowY = (9 + i * 10.5) * unit;
    const lift = dissolveProgress * (12 + i * 4) * unit;
    const slide = dissolveProgress * (14 + i * 6) * unit;

    // Keep row text visible even while it "transforms"
    ctx.save();
    ctx.font = `600 ${5.8 * unit}px Arial, Helvetica, sans-serif`;
    ctx.fillStyle = 'rgba(215, 208, 199, 0.88)';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(row.time, -42 * unit + slide, rowY - lift);
    ctx.restore();

    ctx.beginPath();
    ctx.moveTo(-16 * unit + slide, rowY - lift);
    ctx.lineTo((-16 + row.width) * unit + slide, rowY - lift);
    ctx.strokeStyle = 'rgba(158, 148, 139, 0.9)';
    ctx.lineWidth = 2 * unit;
    ctx.lineCap = 'round';
    ctx.stroke();
  });

  // Extraction points along right edge
  for (let i = 0; i < 4; i++) {
    const py = (-27 + i * 20) * unit;
    const pulse = 1 + Math.sin(t * 3 + i) * 0.16;

    ctx.beginPath();
    ctx.arc(58 * unit, py, 3.2 * unit * pulse, 0, TAU);
    ctx.fillStyle = 'rgba(215, 208, 199, 0.48)';
    ctx.fill();
  }

  ctx.restore();
};

    const drawOutputShape = (
      shape: OutputShape,
      centerX: number,
      centerY: number,
      unit: number,
      t: number,
      assembleProgress: number,
      dissolveProgress: number,
      index: number
    ) => {
      const stagger = Math.max(0, Math.min(1, assembleProgress * 1.35 - index * 0.15));
      const scale = easeOutBack(stagger) * (1 - dissolveProgress * 0.18);
      const alpha = Math.max(0, Math.min(1, stagger * 1.2)) * (1 - dissolveProgress * 0.78);

      if (alpha <= 0.01 || scale <= 0.01) return;

      const x = centerX + shape.x * unit;
      const y = centerY + shape.y * unit;
      const spin = t * (index % 2 === 0 ? 0.42 : -0.34) + shape.rotation;
      const breathe = 1 + Math.sin(t * 2.1 + shape.phase) * 0.035;
      const finalScale = scale * breathe;

      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(spin);
      ctx.scale(finalScale, finalScale);

      const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, shape.size * 2.35 * unit);
      glow.addColorStop(0, `rgba(${shape.color}, ${0.26 * alpha})`);
      glow.addColorStop(1, `rgba(${shape.color}, 0)`);

      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, 0, shape.size * 2.35 * unit, 0, TAU);
      ctx.fill();

      ctx.beginPath();

      if (shape.type === 'circle') {
        ctx.arc(0, 0, shape.size * unit, 0, TAU);
      } else if (shape.type === 'square') {
        const half = (shape.size * unit) / 2;
        drawRoundedRect(ctx, -half, -half, shape.size * unit, shape.size * unit, 5 * unit);
      } else if (shape.type === 'triangle') {
        for (let i = 0; i < 3; i++) {
          const angle = -Math.PI / 2 + (i * TAU) / 3;
          const px = Math.cos(angle) * shape.size * unit;
          const py = Math.sin(angle) * shape.size * unit;

          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }

        ctx.closePath();
      } else {
        for (let i = 0; i < 6; i++) {
          const angle = (i * TAU) / 6;
          const px = Math.cos(angle) * shape.size * unit;
          const py = Math.sin(angle) * shape.size * unit;

          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }

        ctx.closePath();
      }

      ctx.fillStyle = `rgba(${shape.color}, ${0.045 * alpha})`;
      ctx.fill();

      ctx.strokeStyle = `rgba(${shape.color}, ${0.72 * alpha})`;
      ctx.lineWidth = 2.6 * unit;
      ctx.stroke();

      // Inner construction mark
      ctx.beginPath();
      ctx.arc(0, 0, shape.size * 0.22 * unit, 0, TAU);
      ctx.fillStyle = `rgba(215, 208, 199, ${0.48 * alpha})`;
      ctx.fill();

      ctx.restore();
    };

    const draw = (now: number) => {
      const rawT = (now - startTime) / 1000;
      const t = prefersReducedMotion ? 4.1 : rawT;
      const dt = Math.min(0.033, (now - lastNow) / 1000 || 0.016);
      lastNow = now;

      const centerX = width / 2;
      const centerY = height / 2;
      const unit = Math.min(width / 800, height / 256);

      ctx.clearRect(0, 0, width, height);

      // Loop timing
      const cycleDuration = 5.8;
      const extractDuration = 1.35;
      const flowDuration = 2.4;
      const assembleDuration = 1.25;
      const holdDuration = 0.45;

      const cycleIndex = Math.floor(t / cycleDuration);
      const cyclePhase = t % cycleDuration;

      const extractProgress = easeInOutCubic(Math.min(1, cyclePhase / extractDuration));
      const flowProgress = easeInOutCubic(
        Math.max(0, Math.min(1, (cyclePhase - 0.5) / flowDuration))
      );
      const assembleProgress = easeOutCubic(
        Math.max(0, Math.min(1, (cyclePhase - 1.75) / assembleDuration))
      );

      const dissolveStart = extractDuration + flowDuration + assembleDuration + holdDuration;
      const dissolveProgress = easeInOutCubic(
        Math.max(0, Math.min(1, (cyclePhase - dissolveStart) / (cycleDuration - dissolveStart)))
      );

      const assemblyCenter = {
        x: centerX + 132 * unit,
        y: centerY + 8 * unit,
      };

      if (
        !prefersReducedMotion &&
        assembleProgress > 0.55 &&
        lastBurstCycle !== cycleIndex
      ) {
        emitAssemblyBurst(assemblyCenter.x, assemblyCenter.y, unit);
        lastBurstCycle = cycleIndex;
      }

      // Background bloom
      const backgroundGlow = ctx.createRadialGradient(
        centerX,
        centerY,
        0,
        centerX,
        centerY,
        Math.max(width, height) * 0.58
      );

      backgroundGlow.addColorStop(0, 'rgba(45, 64, 143, 0.13)');
      backgroundGlow.addColorStop(0.38, 'rgba(78, 100, 125, 0.07)');
      backgroundGlow.addColorStop(0.76, 'rgba(158, 148, 139, 0.026)');
      backgroundGlow.addColorStop(1, 'rgba(45, 64, 143, 0)');

      ctx.fillStyle = backgroundGlow;
      ctx.fillRect(0, 0, width, height);

      // Horizontal production haze
      const haze = ctx.createLinearGradient(0, centerY - 58 * unit, 0, centerY + 58 * unit);
      haze.addColorStop(0, 'rgba(215, 208, 199, 0)');
      haze.addColorStop(0.5, 'rgba(215, 208, 199, 0.04)');
      haze.addColorStop(1, 'rgba(215, 208, 199, 0)');

      ctx.fillStyle = haze;
      ctx.fillRect(0, centerY - 74 * unit, width, 148 * unit);

      // Background dust
      ctx.save();
      ctx.translate(centerX, centerY);
      ctx.scale(1, 0.58);

      backgroundDust.forEach((dust, index) => {
        const angle = dust.angle + t * dust.speed;
        const x = Math.cos(angle) * dust.radius * unit;
        const y = Math.sin(angle) * dust.radius * unit;
        const alpha = 0.055 + Math.max(0, Math.sin(t * 1.2 + dust.phase)) * 0.11;

        ctx.fillStyle =
          index % 5 === 0
            ? `rgba(158, 148, 139, ${alpha})`
            : `rgba(215, 208, 199, ${alpha * 0.75})`;

        ctx.beginPath();
        ctx.arc(x, y, dust.size * unit, 0, TAU);
        ctx.fill();
      });

      ctx.restore();

      // Left source document
      drawDocument(
        centerX - 208 * unit,
        centerY,
        unit,
        t,
        Math.max(0, extractProgress - dissolveProgress * 0.35)
      );

      // Transformation chamber / middle routing field
      ctx.save();
      ctx.translate(centerX, centerY);
      ctx.scale(1, 0.62);

      for (let i = 0; i < 3; i++) {
        const radius = (48 + i * 23) * unit;
        const rotation = t * (i % 2 === 0 ? 0.18 : -0.13);

        ctx.save();
        ctx.rotate(rotation);

        ctx.beginPath();
        ctx.arc(0, 0, radius, 0, TAU);
        ctx.strokeStyle = `rgba(${i === 1 ? '158, 148, 139' : '45, 64, 143'}, ${0.07 + flowProgress * 0.035})`;
        ctx.lineWidth = 1.1 * unit;
        ctx.setLineDash([7 * unit, 9 * unit]);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.restore();
      }

      ctx.restore();

      // Curved data lanes
      const sourcePoint = {
        x: centerX - 150 * unit,
        y: centerY,
      };

      const targetPoint = {
        x: centerX + 76 * unit,
        y: centerY,
      };

      lanes.forEach((lane, laneIndex) => {
        const start: Point = {
          x: sourcePoint.x,
          y: sourcePoint.y + lane.offset * unit,
        };

        const end: Point = {
          x: targetPoint.x + laneIndex * 14 * unit,
          y: targetPoint.y + (lane.offset * 0.74) * unit,
        };

        const control: Point = {
          x: centerX - 12 * unit,
          y: centerY + lane.bend * unit,
        };

        // Base lane
        ctx.beginPath();
        ctx.moveTo(start.x, start.y);
        ctx.quadraticCurveTo(control.x, control.y, end.x, end.y);
        ctx.strokeStyle = `rgba(${lane.color}, ${0.09 + flowProgress * 0.07})`;
        ctx.lineWidth = 1.35 * unit;
        ctx.stroke();

        // Animated packets
        for (let i = 0; i < 3; i++) {
          const packetProgress = (t * 0.31 + lane.phase + i * 0.33) % 1;
          const packetVisibility =
            Math.sin(packetProgress * Math.PI) *
            flowProgress *
            (1 - dissolveProgress);

          if (packetVisibility <= 0.02) continue;

          const point = quadraticPoint(start, control, end, easeInOutCubic(packetProgress));
          const previous = quadraticPoint(
            start,
            control,
            end,
            easeInOutCubic(Math.max(0, packetProgress - 0.025))
          );

          const angle = Math.atan2(point.y - previous.y, point.x - previous.x);

          ctx.save();
          ctx.translate(point.x, point.y);
          ctx.rotate(angle);

          const packetGradient = ctx.createLinearGradient(-14 * unit, 0, 14 * unit, 0);
          packetGradient.addColorStop(0, `rgba(${lane.color}, 0)`);
          packetGradient.addColorStop(0.45, `rgba(215, 208, 199, ${0.72 * packetVisibility})`);
          packetGradient.addColorStop(1, `rgba(${lane.color}, 0)`);

          ctx.fillStyle = packetGradient;
          ctx.beginPath();
          ctx.ellipse(0, 0, 14 * unit, 3.2 * unit, 0, 0, TAU);
          ctx.fill();

          ctx.fillStyle = `rgba(${lane.color}, ${0.42 * packetVisibility})`;
          ctx.beginPath();
          ctx.arc(0, 0, 2.4 * unit, 0, TAU);
          ctx.fill();

          ctx.restore();
        }
      });

      // Assembly field connectors
      const shapePositions = outputShapes.map((shape) => ({
        x: centerX + shape.x * unit,
        y: centerY + shape.y * unit,
      }));

      if (assembleProgress > 0.03) {
        ctx.save();

        shapePositions.forEach((position, index) => {
          const alpha = assembleProgress * (1 - dissolveProgress) * 0.28;

          ctx.beginPath();
          ctx.moveTo(assemblyCenter.x, assemblyCenter.y);
          ctx.lineTo(position.x, position.y);
          ctx.strokeStyle = `rgba(215, 208, 199, ${alpha})`;
          ctx.lineWidth = 1.15 * unit;
          ctx.setLineDash([4 * unit, 7 * unit]);
          ctx.stroke();
          ctx.setLineDash([]);

          if (index > 0) {
            const previous = shapePositions[index - 1];

            ctx.beginPath();
            ctx.moveTo(previous.x, previous.y);
            ctx.lineTo(position.x, position.y);
            ctx.strokeStyle = `rgba(158, 148, 139, ${alpha * 0.7})`;
            ctx.lineWidth = 1 * unit;
            ctx.stroke();
          }
        });

        ctx.restore();
      }

      // Assembly core
      const corePulse = 1 + Math.sin(t * 2.4) * 0.05 + assembleProgress * 0.18;
      const coreGlow = ctx.createRadialGradient(
        assemblyCenter.x,
        assemblyCenter.y,
        0,
        assemblyCenter.x,
        assemblyCenter.y,
        62 * unit * corePulse
      );

      coreGlow.addColorStop(0, `rgba(45, 64, 143, ${0.18 * assembleProgress})`);
      coreGlow.addColorStop(0.48, `rgba(158, 148, 139, ${0.09 * assembleProgress})`);
      coreGlow.addColorStop(1, 'rgba(45, 64, 143, 0)');

      ctx.fillStyle = coreGlow;
      ctx.beginPath();
      ctx.arc(assemblyCenter.x, assemblyCenter.y, 62 * unit * corePulse, 0, TAU);
      ctx.fill();

      if (assembleProgress > 0.05) {
        drawGlowDot(
          assemblyCenter.x,
          assemblyCenter.y,
          5.5 * unit * corePulse,
          '215, 208, 199',
          assembleProgress * 0.5 * (1 - dissolveProgress)
        );
      }

      // Right output shapes
      outputShapes.forEach((shape, index) => {
        drawOutputShape(
          shape,
          centerX,
          centerY,
          unit,
          t,
          assembleProgress,
          dissolveProgress,
          index
        );
      });

      // Sparks from assembly
      for (let i = sparks.length - 1; i >= 0; i--) {
        const spark = sparks[i];

        spark.x += spark.vx * dt * 60;
        spark.y += spark.vy * dt * 60;
        spark.vx *= 0.985;
        spark.vy *= 0.985;
        spark.life -= dt;

        if (spark.life <= 0) {
          sparks.splice(i, 1);
          continue;
        }

        const alpha = Math.max(0, spark.life / spark.maxLife);

        ctx.fillStyle = `rgba(${spark.color}, ${alpha * 0.72})`;
        ctx.beginPath();
        ctx.arc(spark.x, spark.y, spark.size * alpha, 0, TAU);
        ctx.fill();
      }

      // Soft vertical scan line through the transform chamber
      const scanX = centerX - 40 * unit + Math.sin(t * 0.7) * 76 * unit;
      const scan = ctx.createLinearGradient(
        scanX,
        centerY - 92 * unit,
        scanX,
        centerY + 92 * unit
      );

      scan.addColorStop(0, 'rgba(215, 208, 199, 0)');
      scan.addColorStop(0.5, `rgba(215, 208, 199, ${0.06 + flowProgress * 0.04})`);
      scan.addColorStop(1, 'rgba(215, 208, 199, 0)');

      ctx.fillStyle = scan;
      ctx.fillRect(scanX - 1 * unit, centerY - 96 * unit, 2 * unit, 192 * unit);

      if (!prefersReducedMotion) {
        animationFrame = requestAnimationFrame(draw);
      }
    };

    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(canvas.parentElement ?? canvas);

    resize();
    draw(performance.now());

    if (!prefersReducedMotion) {
      animationFrame = requestAnimationFrame(draw);
    }

    return () => {
      cancelAnimationFrame(animationFrame);
      resizeObserver.disconnect();
    };
  }, [prefersReducedMotion]);

  return (
    <motion.div
      className="w-full max-w-2xl h-64 relative overflow-visible"
      initial={{ opacity: 0, y: 16, filter: 'blur(8px)' }}
      whileInView={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
      viewport={{ once: true, margin: '-20px' }}
      transition={{ duration: 1.05, ease: [0.16, 1, 0.3, 1] }}
    >
      <canvas
        ref={canvasRef}
        className="absolute inset-0 h-full w-full"
        aria-hidden="true"
      />

      <motion.div
        className="absolute -bottom-12 left-1/2 w-px h-12 origin-top"
        style={{
          background:
            'linear-gradient(to bottom, rgba(158,148,139,0.55), rgba(158,148,139,0))',
        }}
        initial={{ scaleY: 0, opacity: 0 }}
        whileInView={{ scaleY: 1, opacity: 1 }}
        viewport={{ once: true, margin: '-20px' }}
        transition={{ duration: 0.9, delay: 0.55 }}
      />
    </motion.div>
  );
}