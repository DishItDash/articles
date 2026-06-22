import { motion, useReducedMotion } from 'motion/react';
import { useEffect, useRef } from 'react';

export function ClosingGraphic() {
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
    let height = 384;
    let dpr = 1;
    const startTime = performance.now();

    const palette = {
      blue: '#2d408f',
      slate: '#4e647d',
      taupe: '#9e948b',
      softTaupe: '#d7d0c7',
    };

    const particles = Array.from({ length: 110 }, (_, i) => ({
      seed: i * 12.9898,
      orbit: 70 + Math.random() * 155,
      speed: 0.05 + Math.random() * 0.22,
      size: 0.7 + Math.random() * 1.8,
      phase: Math.random() * TAU,
      vertical: 0.42 + Math.random() * 0.35,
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

    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(canvas.parentElement ?? canvas);
    resize();

    const drawArcSegment = (
      radius: number,
      start: number,
      sweep: number,
      strokeStyle: string,
      lineWidth: number
    ) => {
      ctx.beginPath();
      ctx.arc(0, 0, radius, start, start + sweep);
      ctx.strokeStyle = strokeStyle;
      ctx.lineWidth = lineWidth;
      ctx.lineCap = 'round';
      ctx.stroke();
    };

    const drawGlowDot = (
      x: number,
      y: number,
      radius: number,
      color: string,
      alpha: number
    ) => {
      const gradient = ctx.createRadialGradient(x, y, 0, x, y, radius * 5);
      gradient.addColorStop(0, `${color}${Math.round(alpha * 255).toString(16).padStart(2, '0')}`);
      gradient.addColorStop(1, `${color}00`);

      ctx.fillStyle = gradient;
      ctx.beginPath();
      ctx.arc(x, y, radius * 5, 0, TAU);
      ctx.fill();

      ctx.fillStyle = `${color}${Math.round(Math.min(1, alpha + 0.15) * 255)
        .toString(16)
        .padStart(2, '0')}`;
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, TAU);
      ctx.fill();
    };

    const drawFrameBrackets = (radius: number, t: number) => {
      const bracketLength = 26;
      const inset = radius + 26;
      const pulse = 0.35 + Math.sin(t * 1.4) * 0.12;

      ctx.save();
      ctx.translate(width / 2, height / 2);
      ctx.rotate(Math.sin(t * 0.18) * 0.04);

      for (let i = 0; i < 4; i++) {
        ctx.save();
        ctx.rotate((i * TAU) / 4 + Math.PI / 4);

        ctx.strokeStyle = `rgba(158, 148, 139, ${pulse})`;
        ctx.lineWidth = 2;
        ctx.lineCap = 'round';

        ctx.beginPath();
        ctx.moveTo(inset - bracketLength, -inset);
        ctx.lineTo(inset, -inset);
        ctx.lineTo(inset, -inset + bracketLength);
        ctx.stroke();

        ctx.restore();
      }

      ctx.restore();
    };

    const render = (now: number) => {
      const rawT = (now - startTime) / 1000;
      const t = prefersReducedMotion ? 4.5 : rawT;

      ctx.clearRect(0, 0, width, height);

      const centerX = width / 2;
      const centerY = height / 2;
      const unit = Math.min(width, height) / 384;
      const outerRadius = 150 * unit;

      // Atmospheric background bloom
      const backgroundGlow = ctx.createRadialGradient(
        centerX,
        centerY,
        0,
        centerX,
        centerY,
        Math.max(width, height) * 0.58
      );

      backgroundGlow.addColorStop(0, 'rgba(45, 64, 143, 0.18)');
      backgroundGlow.addColorStop(0.32, 'rgba(78, 100, 125, 0.08)');
      backgroundGlow.addColorStop(0.72, 'rgba(158, 148, 139, 0.035)');
      backgroundGlow.addColorStop(1, 'rgba(45, 64, 143, 0)');

      ctx.fillStyle = backgroundGlow;
      ctx.fillRect(0, 0, width, height);

      // Soft horizontal cinematic haze
      const haze = ctx.createLinearGradient(0, centerY - 80 * unit, 0, centerY + 80 * unit);
      haze.addColorStop(0, 'rgba(45, 64, 143, 0)');
      haze.addColorStop(0.5, 'rgba(215, 208, 199, 0.045)');
      haze.addColorStop(1, 'rgba(45, 64, 143, 0)');

      ctx.fillStyle = haze;
      ctx.fillRect(0, centerY - 100 * unit, width, 200 * unit);

      // Deep field particles
      particles.forEach((particle, index) => {
        const angle = particle.phase + t * particle.speed;
        const drift = Math.sin(t * 0.7 + particle.seed) * 10 * unit;
        const x = centerX + Math.cos(angle) * particle.orbit * unit + drift;
        const y = centerY + Math.sin(angle) * particle.orbit * particle.vertical * unit;

        const alpha =
          0.08 +
          Math.max(0, Math.sin(t * 1.8 + index * 0.41)) * 0.22;

        drawGlowDot(
          x,
          y,
          particle.size * unit,
          index % 4 === 0 ? palette.taupe : palette.blue,
          alpha
        );
      });

      // Radiating scanner sweep
      ctx.save();
      ctx.translate(centerX, centerY);
      ctx.rotate(t * 0.18);

      const sweepGradient = ctx.createRadialGradient(0, 0, 0, 0, 0, outerRadius * 1.15);
      sweepGradient.addColorStop(0, 'rgba(158, 148, 139, 0.08)');
      sweepGradient.addColorStop(0.45, 'rgba(45, 64, 143, 0.045)');
      sweepGradient.addColorStop(1, 'rgba(45, 64, 143, 0)');

      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, outerRadius * 1.15, -0.18, 0.18);
      ctx.closePath();
      ctx.fillStyle = sweepGradient;
      ctx.fill();

      ctx.restore();

      // Orbital arc system
      ctx.save();
      ctx.translate(centerX, centerY);

      const orbitalLayers = [
        { radius: 150, speed: 0.18, color: '45, 64, 143', width: 1.6 },
        { radius: 126, speed: -0.26, color: '158, 148, 139', width: 1.2 },
        { radius: 103, speed: 0.34, color: '78, 100, 125', width: 1.8 },
        { radius: 78, speed: -0.42, color: '45, 64, 143', width: 1.3 },
      ];

      orbitalLayers.forEach((layer, layerIndex) => {
        ctx.save();
        ctx.rotate(t * layer.speed);

        // Ghost ring
        ctx.beginPath();
        ctx.arc(0, 0, layer.radius * unit, 0, TAU);
        ctx.strokeStyle = `rgba(${layer.color}, ${0.08 + layerIndex * 0.025})`;
        ctx.lineWidth = layer.width * unit;
        ctx.stroke();

        // Animated broken arcs
        for (let i = 0; i < 6; i++) {
          const start = (i * TAU) / 6 + Math.sin(t * 0.6 + i) * 0.12;
          const sweep = 0.34 + Math.sin(t * 1.1 + i + layerIndex) * 0.08;
          const alpha = 0.18 + Math.max(0, Math.sin(t * 1.7 + i)) * 0.28;

          drawArcSegment(
            layer.radius * unit,
            start,
            sweep,
            `rgba(${layer.color}, ${alpha})`,
            layer.width * unit
          );
        }

        ctx.restore();
      });

      // Outer tick marks
      ctx.save();
      ctx.rotate(-t * 0.12);

      for (let i = 0; i < 48; i++) {
        const angle = (i * TAU) / 48;
        const active = Math.sin(t * 2.2 + i * 0.45);
        const length = i % 6 === 0 ? 12 : 6;
        const alpha = i % 6 === 0 ? 0.38 : 0.16 + Math.max(0, active) * 0.18;

        const r1 = outerRadius + 4 * unit;
        const r2 = outerRadius + length * unit;

        ctx.beginPath();
        ctx.moveTo(Math.cos(angle) * r1, Math.sin(angle) * r1);
        ctx.lineTo(Math.cos(angle) * r2, Math.sin(angle) * r2);
        ctx.strokeStyle = `rgba(158, 148, 139, ${alpha})`;
        ctx.lineWidth = i % 6 === 0 ? 1.8 * unit : 1 * unit;
        ctx.lineCap = 'round';
        ctx.stroke();
      }

      ctx.restore();
      ctx.restore();

      // Signal paths / production-routing lines
      ctx.save();
      ctx.translate(centerX, centerY);

      for (let i = 0; i < 8; i++) {
        const angle = (i * TAU) / 8 + t * 0.08;
        const startRadius = 38 * unit;
        const endRadius = 132 * unit;

        const x1 = Math.cos(angle) * startRadius;
        const y1 = Math.sin(angle) * startRadius * 0.66;
        const x2 = Math.cos(angle + 0.48) * endRadius;
        const y2 = Math.sin(angle + 0.48) * endRadius * 0.66;

        const c1x = Math.cos(angle + 0.2) * 82 * unit;
        const c1y = Math.sin(angle + 0.2) * 28 * unit;
        const c2x = Math.cos(angle + 0.4) * 102 * unit;
        const c2y = Math.sin(angle + 0.4) * 70 * unit;

        const alpha = 0.08 + Math.max(0, Math.sin(t * 1.5 + i)) * 0.14;

        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.bezierCurveTo(c1x, c1y, c2x, c2y, x2, y2);
        ctx.strokeStyle = `rgba(215, 208, 199, ${alpha})`;
        ctx.lineWidth = 1 * unit;
        ctx.stroke();

        if (i % 2 === 0) {
          drawGlowDot(x2, y2, 1.6 * unit, palette.softTaupe, alpha + 0.1);
        }
      }

      ctx.restore();

      // Central aperture blades
      ctx.save();
      ctx.translate(centerX, centerY);
      ctx.rotate(t * 0.22);

      for (let i = 0; i < 7; i++) {
        ctx.save();
        ctx.rotate((i * TAU) / 7);

        const bladeGradient = ctx.createLinearGradient(0, -52 * unit, 68 * unit, 28 * unit);
        bladeGradient.addColorStop(0, 'rgba(45, 64, 143, 0.32)');
        bladeGradient.addColorStop(0.5, 'rgba(78, 100, 125, 0.18)');
        bladeGradient.addColorStop(1, 'rgba(158, 148, 139, 0.10)');

        ctx.beginPath();
        ctx.moveTo(12 * unit, -5 * unit);
        ctx.lineTo(62 * unit, -23 * unit);
        ctx.quadraticCurveTo(75 * unit, -5 * unit, 58 * unit, 12 * unit);
        ctx.lineTo(22 * unit, 28 * unit);
        ctx.quadraticCurveTo(5 * unit, 12 * unit, 12 * unit, -5 * unit);
        ctx.closePath();

        ctx.fillStyle = bladeGradient;
        ctx.fill();

        ctx.strokeStyle = 'rgba(215, 208, 199, 0.18)';
        ctx.lineWidth = 1 * unit;
        ctx.stroke();

        ctx.restore();
      }

      ctx.restore();

      // Central shield / lens core
      ctx.save();
      ctx.translate(centerX, centerY);
      ctx.rotate(-t * 0.16);

      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const angle = (i * TAU) / 6 - Math.PI / 6;
        const radius = 42 * unit;
        const x = Math.cos(angle) * radius;
        const y = Math.sin(angle) * radius;

        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();

      const coreGradient = ctx.createLinearGradient(-44 * unit, -44 * unit, 44 * unit, 44 * unit);
      coreGradient.addColorStop(0, 'rgba(45, 64, 143, 0.52)');
      coreGradient.addColorStop(0.48, 'rgba(78, 100, 125, 0.32)');
      coreGradient.addColorStop(1, 'rgba(158, 148, 139, 0.18)');

      ctx.fillStyle = coreGradient;
      ctx.fill();

      ctx.strokeStyle = 'rgba(215, 208, 199, 0.62)';
      ctx.lineWidth = 2.2 * unit;
      ctx.stroke();

      ctx.restore();

      // Inner breathing lens
      const pulse = 1 + Math.sin(t * 2.2) * 0.08;
      const innerRadius = 17 * unit * pulse;

      const innerGlow = ctx.createRadialGradient(
        centerX,
        centerY,
        0,
        centerX,
        centerY,
        54 * unit
      );

      innerGlow.addColorStop(0, 'rgba(215, 208, 199, 0.92)');
      innerGlow.addColorStop(0.28, 'rgba(158, 148, 139, 0.38)');
      innerGlow.addColorStop(1, 'rgba(45, 64, 143, 0)');

      ctx.fillStyle = innerGlow;
      ctx.beginPath();
      ctx.arc(centerX, centerY, 54 * unit, 0, TAU);
      ctx.fill();

      ctx.beginPath();
      ctx.arc(centerX, centerY, innerRadius, 0, TAU);
      ctx.fillStyle = 'rgba(158, 148, 139, 0.76)';
      ctx.fill();

      ctx.beginPath();
      ctx.arc(centerX, centerY, innerRadius + 6 * unit, 0, TAU);
      ctx.strokeStyle = 'rgba(215, 208, 199, 0.46)';
      ctx.lineWidth = 1.4 * unit;
      ctx.stroke();

      // Floating diamonds, now with depth
      for (let i = 0; i < 4; i++) {
        const angle = t * 0.28 + (i * TAU) / 4;
        const x = centerX + Math.cos(angle) * 182 * unit;
        const y = centerY + Math.sin(angle) * 78 * unit;
        const diamondSize = (7 + Math.sin(t * 1.4 + i) * 1.5) * unit;

        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(-t * 0.35 + i);

        ctx.beginPath();
        ctx.moveTo(0, -diamondSize * 1.5);
        ctx.lineTo(diamondSize, 0);
        ctx.lineTo(0, diamondSize * 1.5);
        ctx.lineTo(-diamondSize, 0);
        ctx.closePath();

        ctx.fillStyle = 'rgba(78, 100, 125, 0.20)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(215, 208, 199, 0.36)';
        ctx.lineWidth = 1.4 * unit;
        ctx.stroke();

        ctx.restore();
      }

      drawFrameBrackets(outerRadius, t);

      // Subtle scanline shimmer
      ctx.save();
      ctx.globalAlpha = 0.08;

      for (let y = centerY - 120 * unit; y < centerY + 120 * unit; y += 8 * unit) {
        const offset = Math.sin(t * 1.3 + y * 0.04) * 12 * unit;

        ctx.beginPath();
        ctx.moveTo(centerX - 210 * unit + offset, y);
        ctx.lineTo(centerX + 210 * unit + offset, y);
        ctx.strokeStyle = 'rgba(215, 208, 199, 0.35)';
        ctx.lineWidth = 0.6 * unit;
        ctx.stroke();
      }

      ctx.restore();

      if (!prefersReducedMotion) {
        animationFrame = requestAnimationFrame(render);
      }
    };

    render(performance.now());

    return () => {
      cancelAnimationFrame(animationFrame);
      resizeObserver.disconnect();
    };
  }, [prefersReducedMotion]);

  return (
    <motion.div
      className="w-full max-w-2xl h-96 relative overflow-visible"
      initial={{ opacity: 0, y: 18, filter: 'blur(8px)' }}
      whileInView={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
      viewport={{ once: true, margin: '-20px' }}
      transition={{ duration: 1.1, ease: [0.16, 1, 0.3, 1] }}
    >
      <motion.div
        className="absolute -top-16 left-1/2 w-px h-16 origin-bottom"
        style={{
          background:
            'linear-gradient(to bottom, rgba(158,148,139,0), rgba(158,148,139,0.55))',
        }}
        initial={{ scaleY: 0, opacity: 0 }}
        whileInView={{ scaleY: 1, opacity: 1 }}
        viewport={{ once: true, margin: '-20px' }}
        transition={{ duration: 0.9, delay: 0.1 }}
      />

      <motion.div
        className="absolute left-1/2 -top-1 h-2 w-2 -translate-x-1/2 rounded-full"
        style={{
          backgroundColor: '#9e948b',
          boxShadow: '0 0 28px rgba(158, 148, 139, 0.7)',
        }}
        initial={{ scale: 0, opacity: 0 }}
        whileInView={{ scale: 1, opacity: 0.85 }}
        viewport={{ once: true, margin: '-20px' }}
        transition={{ duration: 0.5, delay: 0.75 }}
      />

      <canvas
        ref={canvasRef}
        className="absolute inset-0 h-full w-full"
        aria-hidden="true"
      />
    </motion.div>
  );
}