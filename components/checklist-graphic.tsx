import { motion, useReducedMotion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';

type PromptItem = {
  title: string;
  detail: string;
  y: number;
  color: string;
  phase: number;
  symbol: 'conversation' | 'series' | 'learning';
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

function clamp01(value: number) {
  return Math.max(0, Math.min(1, value));
}

function easeInOutCubic(t: number) {
  const clamped = clamp01(t);

  return clamped < 0.5
    ? 4 * clamped * clamped * clamped
    : 1 - Math.pow(-2 * clamped + 2, 3) / 2;
}

function easeOutCubic(t: number) {
  const clamped = clamp01(t);
  return 1 - Math.pow(1 - clamped, 3);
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

function getLoopDistance(a: number, b: number) {
  const diff = Math.abs(a - b);
  return Math.min(diff, 1 - diff);
}

export function ChecklistGraphic() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const prefersReducedMotion = useReducedMotion();
  const [isInView, setIsInView] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !isInView) return;

    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) return;

    const TAU = Math.PI * 2;

    let animationFrame = 0;
    let width = 800;
    let height = 384;
    let dpr = 1;

    const startTime = performance.now();
    let lastNow = startTime;
    const lastBurstKeys = new Set<string>();

    const sparks: Spark[] = [];

    const prompts: PromptItem[] = [
      {
        title: 'Create a Highlight Reel',
        detail: 'studio • podcast • interview • follow-up',
        y: -96,
        color: '45, 64, 143',
        phase: 0.16,
        symbol: 'conversation',
      },
      {
        title: 'Turn the panel into a series',
        detail: 'record once • expand the ideas later',
        y: 0,
        color: '158, 148, 139',
        phase: 0.5,
        symbol: 'series',
      },
      {
        title: 'Become training or course material',
        detail: 'onboarding • professional development • paid learning',
        y: 96,
        color: '78, 100, 125',
        phase: 0.84,
        symbol: 'learning',
      },
    ];

    const backgroundDust = Array.from({ length: 54 }, (_, index) => ({
      angle: (index * TAU) / 54,
      radius: 68 + (index % 10) * 20,
      speed: 0.01 + (index % 7) * 0.004,
      size: 0.7 + (index % 5) * 0.18,
      phase: index * 0.51,
    }));

    const resize = () => {
      const rect = canvas.parentElement?.getBoundingClientRect();

      width = Math.max(1, rect?.width ?? 800);
      height = Math.max(1, rect?.height ?? 384);
      dpr = Math.min(window.devicePixelRatio || 1, 2);

      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const emitSoftBurst = (x: number, y: number, unit: number) => {
      const colors = [
        '45, 64, 143',
        '78, 100, 125',
        '158, 148, 139',
        '215, 208, 199',
      ];

      for (let i = 0; i < 14; i++) {
        const angle = Math.random() * TAU;
        const speed = 0.35 + Math.random() * 1.25;
        const life = 0.6 + Math.random() * 0.5;

        sparks.push({
          x,
          y,
          vx: Math.cos(angle) * speed * unit,
          vy: Math.sin(angle) * speed * unit,
          life,
          maxLife: life,
          size: (0.8 + Math.random() * 1.5) * unit,
          color: colors[Math.floor(Math.random() * colors.length)],
        });
      }
    };

    const drawSacredSymbol = (
      x: number,
      y: number,
      unit: number,
      item: PromptItem,
      activeStrength: number,
      t: number
    ) => {
      const radius = 24 * unit;
      const pulse = 1 + activeStrength * 0.12 + Math.sin(t * 1.8 + item.phase) * 0.025;

      ctx.save();
      ctx.translate(x, y);
      ctx.scale(pulse, pulse);

      const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, 48 * unit);
      glow.addColorStop(0, `rgba(${item.color}, ${0.18 + activeStrength * 0.18})`);
      glow.addColorStop(0.55, `rgba(215, 208, 199, ${0.05 + activeStrength * 0.08})`);
      glow.addColorStop(1, `rgba(${item.color}, 0)`);

      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, 0, 48 * unit, 0, TAU);
      ctx.fill();

      ctx.save();
      ctx.rotate(t * 0.12 + item.phase);

      ctx.beginPath();
      ctx.arc(0, 0, radius, 0, TAU);
      ctx.strokeStyle = `rgba(215, 208, 199, ${0.2 + activeStrength * 0.32})`;
      ctx.lineWidth = 1.4 * unit;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(0, 0, radius * 0.67, 0, TAU);
      ctx.strokeStyle = `rgba(${item.color}, ${0.34 + activeStrength * 0.36})`;
      ctx.lineWidth = 1.6 * unit;
      ctx.stroke();

      if (item.symbol === 'conversation') {
        // Two overlapping circles / conversation becoming continuation
        ctx.beginPath();
        ctx.arc(-8 * unit, 0, 13 * unit, 0, TAU);
        ctx.arc(8 * unit, 0, 13 * unit, 0, TAU);
        ctx.strokeStyle = `rgba(215, 208, 199, ${0.36 + activeStrength * 0.38})`;
        ctx.lineWidth = 1.6 * unit;
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(0, -7 * unit);
        ctx.lineTo(7 * unit, 0);
        ctx.lineTo(0, 7 * unit);
        ctx.lineTo(-7 * unit, 0);
        ctx.closePath();
        ctx.fillStyle = `rgba(158, 148, 139, ${0.32 + activeStrength * 0.34})`;
        ctx.fill();
      }

      if (item.symbol === 'series') {
        // Nested hexagons / one panel becoming multiple episodes
        for (let layer = 0; layer < 3; layer++) {
          const r = (8 + layer * 6) * unit;

          ctx.beginPath();

          for (let i = 0; i < 6; i++) {
            const angle = (i * TAU) / 6 + layer * 0.18;
            const px = Math.cos(angle) * r;
            const py = Math.sin(angle) * r;

            if (i === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }

          ctx.closePath();
          ctx.strokeStyle = `rgba(215, 208, 199, ${
            0.18 + layer * 0.08 + activeStrength * 0.2
          })`;
          ctx.lineWidth = 1.2 * unit;
          ctx.stroke();
        }
      }

      if (item.symbol === 'learning') {
        // Square/circle curriculum seal
        ctx.save();
        ctx.rotate(Math.PI / 4);

        drawRoundedRect(
          ctx,
          -12 * unit,
          -12 * unit,
          24 * unit,
          24 * unit,
          4 * unit
        );

        ctx.strokeStyle = `rgba(215, 208, 199, ${0.34 + activeStrength * 0.34})`;
        ctx.lineWidth = 1.5 * unit;
        ctx.stroke();

        ctx.restore();

        ctx.beginPath();
        ctx.moveTo(-11 * unit, -3 * unit);
        ctx.lineTo(11 * unit, -3 * unit);
        ctx.moveTo(-11 * unit, 4 * unit);
        ctx.lineTo(11 * unit, 4 * unit);
        ctx.strokeStyle = `rgba(158, 148, 139, ${0.4 + activeStrength * 0.32})`;
        ctx.lineWidth = 1.5 * unit;
        ctx.lineCap = 'round';
        ctx.stroke();
      }

      ctx.restore();

      ctx.beginPath();
      ctx.arc(0, 0, 3.8 * unit, 0, TAU);
      ctx.fillStyle = `rgba(245, 240, 232, ${0.62 + activeStrength * 0.28})`;
      ctx.fill();

      ctx.restore();
    };

    const drawFlowThread = (
      centerX: number,
      centerY: number,
      glyphX: number,
      unit: number,
      flowProgress: number,
      t: number
    ) => {
      const topY = centerY + prompts[0].y * unit;
      const midY = centerY + prompts[1].y * unit;
      const bottomY = centerY + prompts[2].y * unit;

      const drawPath = (alpha: number, lineWidth: number) => {
        ctx.beginPath();
        ctx.moveTo(glyphX, topY - 42 * unit);
        ctx.bezierCurveTo(
          glyphX - 34 * unit,
          topY - 12 * unit,
          glyphX + 34 * unit,
          midY - 38 * unit,
          glyphX,
          midY
        );
        ctx.bezierCurveTo(
          glyphX - 34 * unit,
          midY + 38 * unit,
          glyphX + 34 * unit,
          bottomY + 12 * unit,
          glyphX,
          bottomY + 42 * unit
        );
        ctx.strokeStyle = `rgba(215, 208, 199, ${alpha})`;
        ctx.lineWidth = lineWidth;
        ctx.lineCap = 'round';
        ctx.stroke();
      };

      drawPath(0.1, 1.2 * unit);
      drawPath(0.055, 5 * unit);

      // Traveling bead along the vertical flow
      const y = topY - 42 * unit + flowProgress * ((bottomY + 42 * unit) - (topY - 42 * unit));
      const x =
        glyphX +
        Math.sin(flowProgress * TAU * 1.5 + t * 0.18) * 22 * unit;

      const beadGlow = ctx.createRadialGradient(x, y, 0, x, y, 34 * unit);
      beadGlow.addColorStop(0, 'rgba(215, 208, 199, 0.42)');
      beadGlow.addColorStop(0.42, 'rgba(158, 148, 139, 0.16)');
      beadGlow.addColorStop(1, 'rgba(215, 208, 199, 0)');

      ctx.fillStyle = beadGlow;
      ctx.beginPath();
      ctx.arc(x, y, 34 * unit, 0, TAU);
      ctx.fill();

      ctx.fillStyle = 'rgba(245, 240, 232, 0.86)';
      ctx.beginPath();
      ctx.arc(x, y, 3.2 * unit, 0, TAU);
      ctx.fill();

      ctx.strokeStyle = 'rgba(45, 64, 143, 0.4)';
      ctx.lineWidth = 1.2 * unit;
      ctx.beginPath();
      ctx.arc(x, y, 7.8 * unit, 0, TAU);
      ctx.stroke();
    };

    const draw = (now: number) => {
      const rawT = (now - startTime) / 1000;
      const t = prefersReducedMotion ? 5.2 : rawT;
      const dt = Math.min(0.033, (now - lastNow) / 1000 || 0.016);
      lastNow = now;

      const centerX = width / 2;
      const centerY = height / 2;
      const unit = Math.min(width / 800, height / 384);

      ctx.clearRect(0, 0, width, height);

      const cycleDuration = 7.2;
      const flowProgress = (t % cycleDuration) / cycleDuration;
      const cycleIndex = Math.floor(t / cycleDuration);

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
      backgroundGlow.addColorStop(0.38, 'rgba(78, 100, 125, 0.065)');
      backgroundGlow.addColorStop(0.76, 'rgba(158, 148, 139, 0.03)');
      backgroundGlow.addColorStop(1, 'rgba(45, 64, 143, 0)');

      ctx.fillStyle = backgroundGlow;
      ctx.fillRect(0, 0, width, height);

      // Soft horizontal haze
      const haze = ctx.createLinearGradient(
        0,
        centerY - 142 * unit,
        0,
        centerY + 142 * unit
      );

      haze.addColorStop(0, 'rgba(215, 208, 199, 0)');
      haze.addColorStop(0.5, 'rgba(215, 208, 199, 0.04)');
      haze.addColorStop(1, 'rgba(215, 208, 199, 0)');

      ctx.fillStyle = haze;
      ctx.fillRect(0, centerY - 158 * unit, width, 316 * unit);

      // Ambient geometric dust
      ctx.save();
      ctx.translate(centerX, centerY);
      ctx.scale(1, 0.72);

      backgroundDust.forEach((dust, index) => {
        const angle = dust.angle + t * dust.speed;
        const x = Math.cos(angle) * dust.radius * unit;
        const y = Math.sin(angle) * dust.radius * unit;
        const alpha =
          0.045 + Math.max(0, Math.sin(t * 1.05 + dust.phase)) * 0.1;

        ctx.fillStyle =
          index % 5 === 0
            ? `rgba(158, 148, 139, ${alpha})`
            : `rgba(215, 208, 199, ${alpha * 0.72})`;

        ctx.beginPath();
        ctx.arc(x, y, dust.size * unit, 0, TAU);
        ctx.fill();
      });

      ctx.restore();

      const cardWidth = 610 * unit;
      const cardHeight = 76 * unit;
      const cardX = centerX - cardWidth / 2;
      const glyphX = cardX + 58 * unit;
      const textX = cardX + 112 * unit;

      drawFlowThread(centerX, centerY, glyphX, unit, flowProgress, t);

      prompts.forEach((item, index) => {
        const rowY = centerY + item.y * unit;
        const loopDistance = getLoopDistance(flowProgress, item.phase);
        const activeStrength = Math.pow(clamp01(1 - loopDistance / 0.14), 2);
        const settledStrength = 0.22 + activeStrength * 0.78;

        const burstKey = `${cycleIndex}-${index}`;

        if (
          !prefersReducedMotion &&
          activeStrength > 0.92 &&
          !lastBurstKeys.has(burstKey)
        ) {
          emitSoftBurst(glyphX, rowY, unit);
          lastBurstKeys.add(burstKey);

          // Prevent the set from growing forever
          if (lastBurstKeys.size > 12) {
            lastBurstKeys.clear();
            lastBurstKeys.add(burstKey);
          }
        }

        // Card aura
        const cardGlow = ctx.createRadialGradient(
          glyphX,
          rowY,
          0,
          glyphX,
          rowY,
          180 * unit
        );

        cardGlow.addColorStop(
          0,
          `rgba(${item.color}, ${0.08 + activeStrength * 0.13})`
        );
        cardGlow.addColorStop(1, `rgba(${item.color}, 0)`);

        ctx.fillStyle = cardGlow;
        ctx.beginPath();
        ctx.arc(glyphX, rowY, 180 * unit, 0, TAU);
        ctx.fill();

        // Card body
        drawRoundedRect(
          ctx,
          cardX,
          rowY - cardHeight / 2,
          cardWidth,
          cardHeight,
          18 * unit
        );

        ctx.fillStyle = `rgba(10, 16, 36, ${0.1 + activeStrength * 0.035})`;
        ctx.fill();

        ctx.strokeStyle = `rgba(215, 208, 199, ${0.16 + activeStrength * 0.24})`;
        ctx.lineWidth = 1.2 * unit;
        ctx.stroke();

        // Inner geometric border
        drawRoundedRect(
          ctx,
          cardX + 7 * unit,
          rowY - cardHeight / 2 + 7 * unit,
          cardWidth - 14 * unit,
          cardHeight - 14 * unit,
          14 * unit
        );

        ctx.strokeStyle = `rgba(158, 148, 139, ${0.08 + activeStrength * 0.14})`;
        ctx.lineWidth = 1 * unit;
        ctx.stroke();

        drawSacredSymbol(glyphX, rowY, unit, item, activeStrength, t);

        // Question text
        ctx.save();
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';

        ctx.font = `700 ${18.5 * unit}px Georgia, "Times New Roman", serif`;
        ctx.fillStyle = `rgba(0, 0, 0, ${0.84 + activeStrength * 0.14})`;
        ctx.fillText(item.title, textX, rowY - 9 * unit);

        ctx.font = `500 ${10.2 * unit}px Arial, Helvetica, sans-serif`;
        ctx.fillStyle = `rgba(0, 0, 0, ${0.72 + activeStrength * 0.18})`;
        ctx.fillText(item.detail, textX, rowY + 17 * unit);

        ctx.restore();

        // Small right-side diamond, not a tech status pill
        const diamondX = cardX + cardWidth - 42 * unit;
        const diamondSize = (7 + activeStrength * 3) * unit;

        ctx.save();
        ctx.translate(diamondX, rowY);
        ctx.rotate(Math.PI / 4 + t * 0.08);

        drawRoundedRect(
          ctx,
          -diamondSize / 2,
          -diamondSize / 2,
          diamondSize,
          diamondSize,
          2 * unit
        );

        ctx.fillStyle = `rgba(${item.color}, ${0.16 + activeStrength * 0.2})`;
        ctx.fill();

        ctx.strokeStyle = `rgba(215, 208, 199, ${0.2 + activeStrength * 0.34})`;
        ctx.lineWidth = 1.2 * unit;
        ctx.stroke();

        ctx.restore();
      });

      // Sparks
      for (let i = sparks.length - 1; i >= 0; i--) {
        const spark = sparks[i];

        spark.x += spark.vx * dt * 60;
        spark.y += spark.vy * dt * 60;
        spark.vx *= 0.982;
        spark.vy *= 0.982;
        spark.life -= dt;

        if (spark.life <= 0) {
          sparks.splice(i, 1);
          continue;
        }

        const alpha = Math.max(0, spark.life / spark.maxLife);

        ctx.fillStyle = `rgba(${spark.color}, ${alpha * 0.6})`;
        ctx.beginPath();
        ctx.arc(spark.x, spark.y, spark.size * alpha, 0, TAU);
        ctx.fill();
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
  }, [isInView, prefersReducedMotion]);

  return (
    <motion.div
      className="w-full max-w-2xl h-96 relative overflow-visible"
      initial={{ opacity: 0, y: 16, filter: 'blur(8px)' }}
      whileInView={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
      onViewportEnter={() => setIsInView(true)}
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