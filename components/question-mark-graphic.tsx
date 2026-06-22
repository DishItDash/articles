import { motion, useReducedMotion } from 'motion/react';
import { useEffect, useRef } from 'react';

type Point = {
  x: number;
  y: number;
};

type Particle = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
};

function cubicPoint(
  p0: Point,
  p1: Point,
  p2: Point,
  p3: Point,
  t: number
): Point {
  const mt = 1 - t;

  return {
    x:
      mt * mt * mt * p0.x +
      3 * mt * mt * t * p1.x +
      3 * mt * t * t * p2.x +
      t * t * t * p3.x,
    y:
      mt * mt * mt * p0.y +
      3 * mt * mt * t * p1.y +
      3 * mt * t * t * p2.y +
      t * t * t * p3.y,
  };
}

function buildQuestionPath(): Point[] {
  const points: Point[] = [];

  const curves = [
    {
      p0: { x: -42, y: -22 },
      p1: { x: -45, y: -64 },
      p2: { x: -18, y: -88 },
      p3: { x: 12, y: -86 },
    },
    {
      p0: { x: 12, y: -86 },
      p1: { x: 48, y: -84 },
      p2: { x: 66, y: -58 },
      p3: { x: 60, y: -29 },
    },
    {
      p0: { x: 60, y: -29 },
      p1: { x: 55, y: -5 },
      p2: { x: 34, y: 8 },
      p3: { x: 10, y: 22 },
    },
    {
      p0: { x: 10, y: 22 },
      p1: { x: -3, y: 30 },
      p2: { x: -7, y: 40 },
      p3: { x: -7, y: 58 },
    },
  ];

  curves.forEach((curve, curveIndex) => {
    for (let i = 0; i <= 34; i++) {
      if (curveIndex > 0 && i === 0) continue;
      points.push(cubicPoint(curve.p0, curve.p1, curve.p2, curve.p3, i / 34));
    }
  });

  return points;
}

const QUESTION_POINTS = buildQuestionPath();

const TRACE_POINTS: Point[] = [
  ...QUESTION_POINTS,
  { x: -6, y: 68 },
  { x: -3, y: 78 },
  { x: 0, y: 88 },
];

function easeInOutCubic(t: number) {
  const clamped = Math.max(0, Math.min(1, t));

  return clamped < 0.5
    ? 4 * clamped * clamped * clamped
    : 1 - Math.pow(-2 * clamped + 2, 3) / 2;
}

function drawPolyline(
  ctx: CanvasRenderingContext2D,
  points: Point[],
  progress: number
) {
  const clamped = Math.max(0, Math.min(1, progress));
  const exactIndex = clamped * (points.length - 1);
  const wholeIndex = Math.floor(exactIndex);
  const localT = exactIndex - wholeIndex;

  ctx.beginPath();

  points.forEach((point, index) => {
    if (index === 0) {
      ctx.moveTo(point.x, point.y);
      return;
    }

    if (index <= wholeIndex) {
      ctx.lineTo(point.x, point.y);
    }
  });

  if (wholeIndex < points.length - 1) {
    const current = points[wholeIndex];
    const next = points[wholeIndex + 1];

    ctx.lineTo(
      current.x + (next.x - current.x) * localT,
      current.y + (next.y - current.y) * localT
    );
  }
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

export function QuestionMarkGraphic() {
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
    let height = 288;
    let dpr = 1;

    const startTime = performance.now();
    let lastNow = startTime;
    let lastBurstCycle = -1;
    let lastImpactTime = -999;

    const particles: Particle[] = [];

    const palette = {
      blue: '#2d408f',
      taupe: '#9e948b',
    };

    const backgroundNodes = Array.from({ length: 34 }, (_, index) => ({
      angle: (index * TAU) / 34,
      radius: 70 + (index % 7) * 18,
      speed: 0.035 + (index % 5) * 0.012,
      size: 1.1 + (index % 3) * 0.4,
      phase: index * 0.67,
    }));

    const resize = () => {
      const rect = canvas.parentElement?.getBoundingClientRect();

      width = Math.max(1, rect?.width ?? 800);
      height = Math.max(1, rect?.height ?? 288);
      dpr = Math.min(window.devicePixelRatio || 1, 2);

      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const emitImpactBurst = (x: number, y: number, unit: number) => {
      const colors = [
        '45, 64, 143',
        '78, 100, 125',
        '158, 148, 139',
        '215, 208, 199',
      ];

      for (let i = 0; i < 28; i++) {
        const angle = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 1.45;
        const speed = 1.2 + Math.random() * 3.2;
        const life = 0.65 + Math.random() * 0.55;

        particles.push({
          x,
          y,
          vx: Math.cos(angle) * speed * unit,
          vy: Math.sin(angle) * speed * unit,
          life,
          maxLife: life,
          size: (1.3 + Math.random() * 2.1) * unit,
          color: colors[Math.floor(Math.random() * colors.length)],
        });
      }
    };

    const drawQuestion = (
      centerX: number,
      centerY: number,
      unit: number,
      traceProgress: number,
      traceOpacity: number,
      t: number
    ) => {
      ctx.save();
      ctx.translate(centerX, centerY - 16 * unit);
      ctx.scale(unit, unit);

      // Ghost body
      ctx.beginPath();
      QUESTION_POINTS.forEach((point, index) => {
        if (index === 0) ctx.moveTo(point.x, point.y);
        else ctx.lineTo(point.x, point.y);
      });

      ctx.strokeStyle = 'rgba(45, 64, 143, 0.18)';
      ctx.lineWidth = 18;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.stroke();

      // Main question mark body
      const bodyGradient = ctx.createLinearGradient(-55, -90, 65, 64);
      bodyGradient.addColorStop(0, '#d7d0c7');
      bodyGradient.addColorStop(0.2, '#9e948b');
      bodyGradient.addColorStop(0.48, '#2d408f');
      bodyGradient.addColorStop(0.78, '#4e647d');
      bodyGradient.addColorStop(1, '#d7d0c7');

      ctx.beginPath();
      QUESTION_POINTS.forEach((point, index) => {
        if (index === 0) ctx.moveTo(point.x, point.y);
        else ctx.lineTo(point.x, point.y);
      });

      ctx.strokeStyle = bodyGradient;
      ctx.lineWidth = 6.5;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.stroke();

      // Animated trace that travels into the dot
      const easedProgress = easeInOutCubic(traceProgress);

      if (traceOpacity > 0.01) {
        drawPolyline(ctx, TRACE_POINTS, easedProgress);

        ctx.strokeStyle = `rgba(215, 208, 199, ${0.92 * traceOpacity})`;
        ctx.lineWidth = 7.5;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.stroke();

        drawPolyline(ctx, TRACE_POINTS, easedProgress);

        ctx.strokeStyle = `rgba(255, 255, 255, ${0.42 * traceOpacity})`;
        ctx.lineWidth = 2.2;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.stroke();

        const exactIndex = easedProgress * (TRACE_POINTS.length - 1);
        const cursorIndex = Math.min(
          TRACE_POINTS.length - 1,
          Math.max(0, Math.floor(exactIndex))
        );

        const cursor = TRACE_POINTS[cursorIndex];
        const cursorPulse = 1 + Math.sin(t * 8) * 0.12;

        ctx.fillStyle = `rgba(215, 208, 199, ${0.95 * traceOpacity})`;
        ctx.beginPath();
        ctx.arc(cursor.x, cursor.y, 4.2 * cursorPulse, 0, TAU);
        ctx.fill();

        ctx.strokeStyle = `rgba(45, 64, 143, ${0.55 * traceOpacity})`;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(cursor.x, cursor.y, 7.5 * cursorPulse, 0, TAU);
        ctx.stroke();
      }

      // Construction points
      QUESTION_POINTS.forEach((point, index) => {
        if (index % 11 !== 0) return;

        const alpha = 0.12 + Math.max(0, Math.sin(t * 2 + index)) * 0.18;

        ctx.fillStyle = `rgba(215, 208, 199, ${alpha})`;
        ctx.beginPath();
        ctx.arc(point.x, point.y, 1.3, 0, TAU);
        ctx.fill();
      });

      ctx.restore();
    };

    const draw = (now: number) => {
      const rawT = (now - startTime) / 1000;
      const t = prefersReducedMotion ? 2.8 : rawT;
      const dt = Math.min(0.033, (now - lastNow) / 1000 || 0.016);
      lastNow = now;

      const centerX = width / 2;
      const centerY = height / 2;
      const unit = Math.min(width / 800, height / 288);

      const dotX = centerX;
      const dotY = centerY + 72 * unit;

      // Continuous loop timing
      const cycleDuration = 4.4;
      const drawDuration = 2.75;
      const impactDuration = 0.35;
      const dissolveDuration = cycleDuration - drawDuration - impactDuration;

      const cycleIndex = Math.floor(t / cycleDuration);
      const cyclePhase = t % cycleDuration;

      let traceProgress = 0;
      let traceOpacity = 1;

      if (cyclePhase < drawDuration) {
        traceProgress = cyclePhase / drawDuration;
        traceOpacity = 1;
      } else if (cyclePhase < drawDuration + impactDuration) {
        traceProgress = 1;
        traceOpacity = 1;
      } else {
        const dissolvePhase =
          (cyclePhase - drawDuration - impactDuration) / dissolveDuration;

        traceProgress = 1;
        traceOpacity = Math.max(0, 1 - easeInOutCubic(dissolvePhase));
      }

      // Trigger particles only when the trace hits the bottom dot
      if (
        !prefersReducedMotion &&
        cyclePhase >= drawDuration &&
        cyclePhase < drawDuration + impactDuration &&
        lastBurstCycle !== cycleIndex
      ) {
        emitImpactBurst(dotX, dotY, unit);
        lastBurstCycle = cycleIndex;
        lastImpactTime = t;
      }

      const timeSinceImpact = t - lastImpactTime;
      const impactActive = timeSinceImpact >= 0 && timeSinceImpact < 0.65;
      const impactStrength = impactActive ? 1 - timeSinceImpact / 0.65 : 0;

      ctx.clearRect(0, 0, width, height);

      // Background glow
      const backgroundGlow = ctx.createRadialGradient(
        centerX,
        centerY,
        0,
        centerX,
        centerY,
        Math.max(width, height) * 0.52
      );

      backgroundGlow.addColorStop(0, 'rgba(45, 64, 143, 0.16)');
      backgroundGlow.addColorStop(0.42, 'rgba(78, 100, 125, 0.075)');
      backgroundGlow.addColorStop(1, 'rgba(45, 64, 143, 0)');

      ctx.fillStyle = backgroundGlow;
      ctx.fillRect(0, 0, width, height);

      // Soft center haze
      const haze = ctx.createLinearGradient(
        0,
        centerY - 76 * unit,
        0,
        centerY + 76 * unit
      );

      haze.addColorStop(0, 'rgba(215, 208, 199, 0)');
      haze.addColorStop(0.5, 'rgba(215, 208, 199, 0.045)');
      haze.addColorStop(1, 'rgba(215, 208, 199, 0)');

      ctx.fillStyle = haze;
      ctx.fillRect(0, centerY - 90 * unit, width, 180 * unit);

      // Lightweight orbit field
      ctx.save();
      ctx.translate(centerX, centerY + 2 * unit);
      ctx.scale(1, 0.62);

      for (let i = 0; i < 3; i++) {
        const radius = (66 + i * 30) * unit;
        const rotation = t * (i % 2 === 0 ? 0.11 : -0.14);

        ctx.save();
        ctx.rotate(rotation);

        ctx.beginPath();
        ctx.arc(0, 0, radius, 0, TAU);
        ctx.strokeStyle = `rgba(${i === 1 ? '158, 148, 139' : '45, 64, 143'}, 0.08)`;
        ctx.lineWidth = 1.2 * unit;
        ctx.stroke();

        for (let j = 0; j < 4; j++) {
          const start = (j * TAU) / 4 + Math.sin(t + j) * 0.06;
          const sweep = 0.28;

          ctx.beginPath();
          ctx.arc(0, 0, radius, start, start + sweep);
          ctx.strokeStyle = `rgba(${i === 1 ? '158, 148, 139' : '45, 64, 143'}, 0.22)`;
          ctx.lineWidth = 2 * unit;
          ctx.lineCap = 'round';
          ctx.stroke();
        }

        ctx.restore();
      }

      backgroundNodes.forEach((node, index) => {
        const angle = node.angle + t * node.speed;
        const x = Math.cos(angle) * node.radius * unit;
        const y = Math.sin(angle) * node.radius * unit;
        const alpha = 0.12 + Math.max(0, Math.sin(t * 1.4 + node.phase)) * 0.22;

        ctx.fillStyle =
          index % 4 === 0
            ? `rgba(158, 148, 139, ${alpha})`
            : `rgba(215, 208, 199, ${alpha * 0.8})`;

        ctx.beginPath();
        ctx.arc(x, y, node.size * unit, 0, TAU);
        ctx.fill();
      });

      ctx.restore();

      // Main animated mark
      drawQuestion(centerX, centerY, unit, traceProgress, traceOpacity, t);

      // Bottom dot
      const idlePulse = 1 + Math.sin(t * 2.5) * 0.045;
      const impactPulse = impactStrength * 0.38;
      const dotPulse = idlePulse + impactPulse;

      const dotGlow = ctx.createRadialGradient(
        dotX,
        dotY,
        0,
        dotX,
        dotY,
        42 * unit * dotPulse
      );

      dotGlow.addColorStop(0, 'rgba(215, 208, 199, 0.88)');
      dotGlow.addColorStop(0.28, 'rgba(158, 148, 139, 0.48)');
      dotGlow.addColorStop(0.72, 'rgba(45, 64, 143, 0.16)');
      dotGlow.addColorStop(1, 'rgba(45, 64, 143, 0)');

      ctx.fillStyle = dotGlow;
      ctx.beginPath();
      ctx.arc(dotX, dotY, 42 * unit * dotPulse, 0, TAU);
      ctx.fill();

      ctx.beginPath();
      ctx.arc(dotX, dotY, 12 * unit * dotPulse, 0, TAU);
      ctx.fillStyle = palette.blue;
      ctx.fill();

      ctx.beginPath();
      ctx.arc(dotX, dotY, 5.5 * unit * dotPulse, 0, TAU);
      ctx.fillStyle = 'rgba(215, 208, 199, 0.74)';
      ctx.fill();

      // Impact-only ripple
      if (impactActive) {
        for (let i = 0; i < 3; i++) {
          const rippleDelay = i * 0.12;
          const local = Math.max(0, timeSinceImpact - rippleDelay);

          if (local > 0.55) continue;

          const normalized = local / 0.55;
          const radius = normalized * 72 * unit;
          const alpha = (1 - normalized) * 0.42;

          ctx.beginPath();
          ctx.arc(dotX, dotY, radius, 0, TAU);
          ctx.strokeStyle = `rgba(215, 208, 199, ${alpha})`;
          ctx.lineWidth = 1.6 * unit;
          ctx.stroke();
        }
      }

      // Impact particles
      for (let i = particles.length - 1; i >= 0; i--) {
        const particle = particles[i];

        particle.x += particle.vx * dt * 60;
        particle.y += particle.vy * dt * 60;
        particle.vx *= 0.985;
        particle.vy += 0.018 * unit * dt * 60;
        particle.life -= dt;

        if (particle.life <= 0) {
          particles.splice(i, 1);
          continue;
        }

        const alpha = Math.max(0, particle.life / particle.maxLife);

        ctx.fillStyle = `rgba(${particle.color}, ${alpha * 0.72})`;
        ctx.beginPath();
        ctx.arc(particle.x, particle.y, particle.size * alpha, 0, TAU);
        ctx.fill();
      }

      // Floating scope cards
      for (let i = 0; i < 4; i++) {
        const angle = t * 0.14 + (i * TAU) / 4 + Math.PI / 4;
        const x = centerX + Math.cos(angle) * 182 * unit;
        const y = centerY + Math.sin(angle) * 52 * unit;
        const cardW = (28 + (i % 2) * 8) * unit;
        const cardH = 11 * unit;
        const alpha = 0.1 + Math.max(0, Math.sin(t * 1.2 + i)) * 0.08;

        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(Math.sin(t * 0.45 + i) * 0.07);

        drawRoundedRect(ctx, -cardW / 2, -cardH / 2, cardW, cardH, 4 * unit);
        ctx.fillStyle = `rgba(215, 208, 199, ${alpha})`;
        ctx.fill();

        ctx.strokeStyle = `rgba(158, 148, 139, ${alpha + 0.08})`;
        ctx.lineWidth = 1 * unit;
        ctx.stroke();

        ctx.restore();
      }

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
      className="w-full max-w-xl h-72 relative overflow-visible"
      initial={{ opacity: 0, y: 16, filter: 'blur(8px)' }}
      whileInView={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
      viewport={{ once: true, margin: '-20px' }}
      transition={{ duration: 1.05, ease: [0.16, 1, 0.3, 1] }}
    >
      <motion.div
        className="absolute -top-12 left-1/2 w-px h-12 origin-bottom"
        style={{
          background:
            'linear-gradient(to bottom, rgba(158,148,139,0), rgba(158,148,139,0.55))',
        }}
        initial={{ scaleY: 0, opacity: 0 }}
        whileInView={{ scaleY: 1, opacity: 1 }}
        viewport={{ once: true, margin: '-20px' }}
        transition={{ duration: 0.8 }}
      />

      <motion.div
        className="absolute -top-1 left-1/2 h-2 w-2 -translate-x-1/2 rounded-full"
        style={{
          backgroundColor: '#9e948b',
          boxShadow: '0 0 24px rgba(158, 148, 139, 0.65)',
        }}
        initial={{ scale: 0, opacity: 0 }}
        whileInView={{ scale: 1, opacity: 0.85 }}
        viewport={{ once: true, margin: '-20px' }}
        transition={{ duration: 0.45, delay: 0.55 }}
      />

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