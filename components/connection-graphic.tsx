import { motion, useReducedMotion } from 'motion/react';
import { useEffect, useRef } from 'react';

type Point = {
  x: number;
  y: number;
};

type NetworkNode = {
  angle: number;
  radius: number;
  size: number;
  phase: number;
  speed: number;
  labelBars: number;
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

export function ConnectionGraphic() {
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

    const sparks: Spark[] = [];
    const lastNodeBurstTimes = new Map<number, number>();

    const palette = {
      blue: '#2d408f',
      slate: '#4e647d',
      taupe: '#9e948b',
      soft: '#d7d0c7',
    };

    const nodes: NetworkNode[] = [
      { angle: -Math.PI / 2, radius: 124, size: 18, phase: 0.1, speed: 0.04, labelBars: 3 },
      { angle: -Math.PI / 5, radius: 146, size: 16, phase: 1.7, speed: 0.05, labelBars: 2 },
      { angle: Math.PI / 6, radius: 132, size: 19, phase: 2.4, speed: 0.035, labelBars: 4 },
      { angle: Math.PI / 2, radius: 112, size: 17, phase: 3.3, speed: 0.045, labelBars: 3 },
      { angle: Math.PI * 0.82, radius: 145, size: 16, phase: 4.6, speed: 0.032, labelBars: 2 },
      { angle: Math.PI * 1.18, radius: 135, size: 20, phase: 5.2, speed: 0.038, labelBars: 4 },
      { angle: Math.PI * 1.58, radius: 118, size: 15, phase: 6.1, speed: 0.042, labelBars: 3 },
    ];

    const backgroundDust = Array.from({ length: 56 }, (_, index) => ({
      angle: (index * TAU) / 56,
      radius: 48 + (index % 9) * 19,
      speed: 0.018 + (index % 6) * 0.006,
      size: 0.8 + (index % 4) * 0.25,
      phase: index * 0.53,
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

    const getNodePosition = (
      node: NetworkNode,
      centerX: number,
      centerY: number,
      unit: number,
      t: number
    ): Point => {
      const orbitDrift = Math.sin(t * node.speed + node.phase) * 7 * unit;
      const angleDrift = Math.sin(t * 0.07 + node.phase) * 0.055;
      const radius = (node.radius + orbitDrift) * unit;
      const angle = node.angle + angleDrift;

      return {
        x: centerX + Math.cos(angle) * radius,
        y: centerY + Math.sin(angle) * radius * 0.58,
      };
    };

    const getControlPoint = (
      centerX: number,
      centerY: number,
      target: Point,
      index: number,
      unit: number,
      t: number
    ): Point => {
      const midX = (centerX + target.x) / 2;
      const midY = (centerY + target.y) / 2;
      const dx = target.x - centerX;
      const dy = target.y - centerY;
      const length = Math.max(1, Math.hypot(dx, dy));
      const normalX = -dy / length;
      const normalY = dx / length;
      const bend =
        (index % 2 === 0 ? 1 : -1) *
        (22 + Math.sin(t * 0.4 + index) * 5) *
        unit;

      return {
        x: midX + normalX * bend,
        y: midY + normalY * bend,
      };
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

    const emitNodeBurst = (x: number, y: number, unit: number) => {
      const colors = [
        '45, 64, 143',
        '78, 100, 125',
        '158, 148, 139',
        '215, 208, 199',
      ];

      for (let i = 0; i < 14; i++) {
        const angle = Math.random() * TAU;
        const speed = 0.55 + Math.random() * 1.75;
        const life = 0.38 + Math.random() * 0.38;

        sparks.push({
          x,
          y,
          vx: Math.cos(angle) * speed * unit,
          vy: Math.sin(angle) * speed * unit,
          life,
          maxLife: life,
          size: (0.9 + Math.random() * 1.5) * unit,
          color: colors[Math.floor(Math.random() * colors.length)],
        });
      }
    };

    const drawPacket = (
      p0: Point,
      p1: Point,
      p2: Point,
      progress: number,
      unit: number,
      alpha: number
    ) => {
      const eased = easeInOutCubic(progress);
      const point = quadraticPoint(p0, p1, p2, eased);
      const prev = quadraticPoint(p0, p1, p2, Math.max(0, eased - 0.025));
      const angle = Math.atan2(point.y - prev.y, point.x - prev.x);

      ctx.save();
      ctx.translate(point.x, point.y);
      ctx.rotate(angle);

      const packetGradient = ctx.createLinearGradient(-12 * unit, 0, 12 * unit, 0);
      packetGradient.addColorStop(0, `rgba(215, 208, 199, 0)`);
      packetGradient.addColorStop(0.5, `rgba(215, 208, 199, ${0.9 * alpha})`);
      packetGradient.addColorStop(1, `rgba(45, 64, 143, 0)`);

      ctx.fillStyle = packetGradient;
      ctx.beginPath();
      ctx.ellipse(0, 0, 12 * unit, 3.2 * unit, 0, 0, TAU);
      ctx.fill();

      ctx.fillStyle = `rgba(215, 208, 199, ${0.85 * alpha})`;
      ctx.beginPath();
      ctx.arc(0, 0, 2.6 * unit, 0, TAU);
      ctx.fill();

      ctx.restore();
    };

    const drawNode = (
      node: NetworkNode,
      position: Point,
      unit: number,
      t: number,
      activeStrength: number,
      index: number
    ) => {
      const nodeRadius = node.size * unit;
      const pulse = 1 + Math.sin(t * 2 + node.phase) * 0.035 + activeStrength * 0.22;

      const nodeGlow = ctx.createRadialGradient(
        position.x,
        position.y,
        0,
        position.x,
        position.y,
        nodeRadius * 3.2 * pulse
      );

      nodeGlow.addColorStop(0, `rgba(45, 64, 143, ${0.28 + activeStrength * 0.3})`);
      nodeGlow.addColorStop(0.46, `rgba(158, 148, 139, ${0.12 + activeStrength * 0.14})`);
      nodeGlow.addColorStop(1, 'rgba(45, 64, 143, 0)');

      ctx.fillStyle = nodeGlow;
      ctx.beginPath();
      ctx.arc(position.x, position.y, nodeRadius * 3.2 * pulse, 0, TAU);
      ctx.fill();

      ctx.beginPath();
      ctx.arc(position.x, position.y, nodeRadius * pulse, 0, TAU);
      ctx.fillStyle = `rgba(45, 64, 143, ${0.08 + activeStrength * 0.08})`;
      ctx.fill();

      ctx.strokeStyle = `rgba(215, 208, 199, ${0.28 + activeStrength * 0.45})`;
      ctx.lineWidth = 1.7 * unit;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(position.x, position.y, nodeRadius * 0.52 * pulse, 0, TAU);
      ctx.strokeStyle = `rgba(78, 100, 125, ${0.62 + activeStrength * 0.28})`;
      ctx.lineWidth = 2 * unit;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(position.x, position.y, nodeRadius * 0.2 * pulse, 0, TAU);
      ctx.fillStyle = palette.taupe;
      ctx.fill();

      // Small side “metadata” bars
      ctx.save();
      ctx.translate(position.x, position.y);
      ctx.rotate(Math.sin(t * 0.35 + index) * 0.06);

      const barStartX = nodeRadius * 1.32;
      const barY = -node.labelBars * 3.2 * unit;

      for (let i = 0; i < node.labelBars; i++) {
        const barWidth = (10 + ((i + index) % 3) * 5) * unit;
        const barAlpha = 0.14 + activeStrength * 0.18 + Math.max(0, Math.sin(t * 1.6 + i + index)) * 0.06;

        drawRoundedRect(
          ctx,
          barStartX,
          barY + i * 6.2 * unit,
          barWidth,
          2.4 * unit,
          1.2 * unit
        );

        ctx.fillStyle = `rgba(215, 208, 199, ${barAlpha})`;
        ctx.fill();
      }

      ctx.restore();
    };

    const drawHub = (
      centerX: number,
      centerY: number,
      unit: number,
      t: number,
      impactPulse: number
    ) => {
      const pulse = 1 + Math.sin(t * 2.2) * 0.035 + impactPulse * 0.18;

      const glow = ctx.createRadialGradient(
        centerX,
        centerY,
        0,
        centerX,
        centerY,
        76 * unit * pulse
      );

      glow.addColorStop(0, `rgba(45, 64, 143, ${0.34 + impactPulse * 0.18})`);
      glow.addColorStop(0.42, 'rgba(78, 100, 125, 0.12)');
      glow.addColorStop(1, 'rgba(45, 64, 143, 0)');

      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(centerX, centerY, 76 * unit * pulse, 0, TAU);
      ctx.fill();

      ctx.save();
      ctx.translate(centerX, centerY);
      ctx.rotate(t * 0.18);

      // Central hex-routing core
      ctx.beginPath();

      for (let i = 0; i < 6; i++) {
        const angle = (i * TAU) / 6 + Math.PI / 6;
        const radius = 34 * unit * pulse;
        const x = Math.cos(angle) * radius;
        const y = Math.sin(angle) * radius;

        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }

      ctx.closePath();

      const hubGradient = ctx.createLinearGradient(-34 * unit, -34 * unit, 34 * unit, 34 * unit);
      hubGradient.addColorStop(0, 'rgba(215, 208, 199, 0.34)');
      hubGradient.addColorStop(0.45, 'rgba(45, 64, 143, 0.4)');
      hubGradient.addColorStop(1, 'rgba(78, 100, 125, 0.22)');

      ctx.fillStyle = hubGradient;
      ctx.fill();

      ctx.strokeStyle = `rgba(215, 208, 199, ${0.46 + impactPulse * 0.28})`;
      ctx.lineWidth = 2.2 * unit;
      ctx.stroke();

      // Inner aperture marks
      for (let i = 0; i < 6; i++) {
        const angle = (i * TAU) / 6;
        const r1 = 12 * unit;
        const r2 = 24 * unit;

        ctx.beginPath();
        ctx.moveTo(Math.cos(angle) * r1, Math.sin(angle) * r1);
        ctx.lineTo(Math.cos(angle) * r2, Math.sin(angle) * r2);
        ctx.strokeStyle = 'rgba(215, 208, 199, 0.3)';
        ctx.lineWidth = 1.2 * unit;
        ctx.lineCap = 'round';
        ctx.stroke();
      }

      ctx.restore();

      ctx.beginPath();
      ctx.arc(centerX, centerY, 7 * unit * pulse, 0, TAU);
      ctx.fillStyle = 'rgba(215, 208, 199, 0.82)';
      ctx.fill();
    };

    const draw = (now: number) => {
      const rawT = (now - startTime) / 1000;
      const t = prefersReducedMotion ? 4.2 : rawT;
      const dt = Math.min(0.033, (now - lastNow) / 1000 || 0.016);
      lastNow = now;

      const centerX = width / 2;
      const centerY = height / 2;
      const unit = Math.min(width / 800, height / 256);

      ctx.clearRect(0, 0, width, height);

      // Ambient background
      const backgroundGlow = ctx.createRadialGradient(
        centerX,
        centerY,
        0,
        centerX,
        centerY,
        Math.max(width, height) * 0.55
      );

      backgroundGlow.addColorStop(0, 'rgba(45, 64, 143, 0.15)');
      backgroundGlow.addColorStop(0.36, 'rgba(78, 100, 125, 0.075)');
      backgroundGlow.addColorStop(0.72, 'rgba(158, 148, 139, 0.028)');
      backgroundGlow.addColorStop(1, 'rgba(45, 64, 143, 0)');

      ctx.fillStyle = backgroundGlow;
      ctx.fillRect(0, 0, width, height);

      // Horizontal haze
      const haze = ctx.createLinearGradient(0, centerY - 60 * unit, 0, centerY + 60 * unit);
      haze.addColorStop(0, 'rgba(215, 208, 199, 0)');
      haze.addColorStop(0.5, 'rgba(215, 208, 199, 0.04)');
      haze.addColorStop(1, 'rgba(215, 208, 199, 0)');

      ctx.fillStyle = haze;
      ctx.fillRect(0, centerY - 76 * unit, width, 152 * unit);

      const nodePositions = nodes.map((node) =>
        getNodePosition(node, centerX, centerY, unit, t)
      );

      // Background dust field
      ctx.save();
      ctx.translate(centerX, centerY);
      ctx.scale(1, 0.58);

      backgroundDust.forEach((dust, index) => {
        const angle = dust.angle + t * dust.speed;
        const x = Math.cos(angle) * dust.radius * unit;
        const y = Math.sin(angle) * dust.radius * unit;
        const alpha = 0.06 + Math.max(0, Math.sin(t * 1.1 + dust.phase)) * 0.14;

        ctx.fillStyle =
          index % 5 === 0
            ? `rgba(158, 148, 139, ${alpha})`
            : `rgba(215, 208, 199, ${alpha * 0.78})`;

        ctx.beginPath();
        ctx.arc(x, y, dust.size * unit, 0, TAU);
        ctx.fill();
      });

      ctx.restore();

      // Orbital reference rings
      ctx.save();
      ctx.translate(centerX, centerY);
      ctx.scale(1, 0.58);

      for (let ring = 0; ring < 3; ring++) {
        const radius = (72 + ring * 32) * unit;
        const rotation = t * (ring % 2 === 0 ? 0.12 : -0.09);

        ctx.save();
        ctx.rotate(rotation);
        ctx.setLineDash([8 * unit, 10 * unit]);

        ctx.beginPath();
        ctx.arc(0, 0, radius, 0, TAU);
        ctx.strokeStyle = `rgba(${ring === 1 ? '158, 148, 139' : '45, 64, 143'}, 0.09)`;
        ctx.lineWidth = 1.1 * unit;
        ctx.stroke();

        ctx.setLineDash([]);
        ctx.restore();
      }

      ctx.restore();

      // Connection paths
      const hubPoint = { x: centerX, y: centerY };
      let strongestArrival = 0;

      nodePositions.forEach((nodePoint, index) => {
        const control = getControlPoint(centerX, centerY, nodePoint, index, unit, t);

        const packetCycle = (t * 0.33 + index * 0.137) % 1;
        const returnCycle = (t * 0.24 + index * 0.19 + 0.38) % 1;

        const arrivalStrength =
          packetCycle > 0.88
            ? easeOutCubic((packetCycle - 0.88) / 0.12)
            : packetCycle < 0.12
              ? 1 - easeOutCubic(packetCycle / 0.12)
              : 0;

        strongestArrival = Math.max(strongestArrival, arrivalStrength);

        // Trigger small node burst when packet lands
        const lastBurst = lastNodeBurstTimes.get(index) ?? -999;

        if (
          !prefersReducedMotion &&
          packetCycle > 0.965 &&
          t - lastBurst > 1.2
        ) {
          emitNodeBurst(nodePoint.x, nodePoint.y, unit);
          lastNodeBurstTimes.set(index, t);
        }

        // Base connection line
        ctx.beginPath();
        ctx.moveTo(centerX, centerY);
        ctx.quadraticCurveTo(control.x, control.y, nodePoint.x, nodePoint.y);
        ctx.strokeStyle = 'rgba(78, 100, 125, 0.18)';
        ctx.lineWidth = 1.5 * unit;
        ctx.stroke();

        // Brighter active line segment
        ctx.beginPath();
        ctx.moveTo(centerX, centerY);
        ctx.quadraticCurveTo(control.x, control.y, nodePoint.x, nodePoint.y);
        ctx.strokeStyle = `rgba(215, 208, 199, ${0.06 + arrivalStrength * 0.2})`;
        ctx.lineWidth = 2.2 * unit;
        ctx.stroke();

        // Outbound packet
        drawPacket(
          hubPoint,
          control,
          nodePoint,
          packetCycle,
          unit,
          0.55 + arrivalStrength * 0.35
        );

        // Smaller return packet
        if (index % 2 === 0 || index === 3) {
          drawPacket(
            nodePoint,
            control,
            hubPoint,
            returnCycle,
            unit,
            0.28
          );
        }
      });

      // Draw nodes above paths
      nodePositions.forEach((position, index) => {
        const pulseCycle = (t * 0.33 + index * 0.137) % 1;

        const activeStrength =
          pulseCycle > 0.86
            ? easeOutCubic((pulseCycle - 0.86) / 0.14)
            : pulseCycle < 0.12
              ? 1 - easeOutCubic(pulseCycle / 0.12)
              : 0;

        drawNode(nodes[index], position, unit, t, activeStrength, index);
      });

      // Central hub above everything
      drawHub(centerX, centerY, unit, t, strongestArrival);

      // Hub ripple on arrivals
      if (strongestArrival > 0.05) {
        for (let i = 0; i < 2; i++) {
          const radius = (36 + i * 18 + strongestArrival * 28) * unit;
          const alpha = strongestArrival * (0.24 - i * 0.07);

          ctx.beginPath();
          ctx.arc(centerX, centerY, radius, 0, TAU);
          ctx.strokeStyle = `rgba(215, 208, 199, ${alpha})`;
          ctx.lineWidth = 1.4 * unit;
          ctx.stroke();
        }
      }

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

        ctx.fillStyle = `rgba(${spark.color}, ${alpha * 0.72})`;
        ctx.beginPath();
        ctx.arc(spark.x, spark.y, spark.size * alpha, 0, TAU);
        ctx.fill();
      }

      // Subtle vertical scanner
      const scanX = centerX + Math.sin(t * 0.62) * 210 * unit;
      const scan = ctx.createLinearGradient(scanX, centerY - 100 * unit, scanX, centerY + 100 * unit);
      scan.addColorStop(0, 'rgba(215, 208, 199, 0)');
      scan.addColorStop(0.5, 'rgba(215, 208, 199, 0.075)');
      scan.addColorStop(1, 'rgba(215, 208, 199, 0)');

      ctx.fillStyle = scan;
      ctx.fillRect(scanX - 1 * unit, centerY - 108 * unit, 2 * unit, 216 * unit);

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