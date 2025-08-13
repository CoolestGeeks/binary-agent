"use client";

import React, { useRef, useEffect, useCallback, memo } from 'react';
import { cn } from '@/lib/utils';
import { symbolShapes } from './binary-art-shapes';

type BinaryArtProps = {
  className?: string;
  symbol?: string | null;
  onAnimationComplete: () => void;
  textResponse: string;
};

const RAIN_COUNT = 500;
const SPRING_STRENGTH = 0.01;
const FRICTION = 0.85;
const TRANSITION_DURATION = 2000;
const SYMBOL_DISPLAY_DURATION = 4000;

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  targetX: number;
  targetY: number;
  char: '0' | '1';
  size: number;
}

const BinaryArt: React.FC<BinaryArtProps> = ({ className, symbol, onAnimationComplete, textResponse }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const particlesRef = useRef<Particle[]>([]);
  const animationFrameIdRef = useRef<number>();
  const animationStateRef = useRef<'agent' | 'symbol' | 'transitioning'>('agent');
  
  const agentStateRef = useRef({
    idlePhase: 0,
    eyeOpen: 1,
    rightArmAngle: 0,
    waving: false,
    nextBlink: 0,
    lastBlinkTime: 0,
    nextBlinkInterval: 2000 + Math.random() * 5000,
  });

  const gridRef = useRef({
    cell: 12,
    cols: 0,
    rows: 0,
    positions: [] as { x: number; y: number; ch: '0' | '1'; id: number }[],
  });

  const getShapePoints = useCallback((shape: number[][], canvasWidth: number, canvasHeight: number) => {
    if (!shape || shape.length === 0) return [];
    const shapeHeight = shape.length;
    const shapeWidth = shape[0].length;
    const aspectRatio = shapeWidth / shapeHeight;

    let renderWidth = canvasWidth * 0.4;
    let renderHeight = renderWidth / aspectRatio;

    if (renderHeight > canvasHeight * 0.6) {
      renderHeight = canvasHeight * 0.6;
      renderWidth = renderHeight * aspectRatio;
    }

    const startX = (canvasWidth - renderWidth) / 2;
    const startY = (canvasHeight - renderHeight) / 2;
    const cellWidth = renderWidth / shapeWidth;
    const cellHeight = renderHeight / shapeHeight;

    const points: { x: number; y: number }[] = [];
    for (let y = 0; y < shapeHeight; y++) {
      for (let x = 0; x < shapeWidth; x++) {
        if (shape[y][x] === 1) {
          points.push({
            x: startX + x * cellWidth,
            y: startY + y * cellHeight,
          });
        }
      }
    }
    return points;
  }, []);

  const assignTargetsToPoints = useCallback((points: { x: number; y: number }[]) => {
      for (let i = 0; i < particlesRef.current.length; i++) {
        const particle = particlesRef.current[i];
        if (points.length > 0) {
            const target = points[i % points.length];
            particle.targetX = target.x + (Math.random() - 0.5) * 5;
            particle.targetY = target.y + (Math.random() - 0.5) * 5;
        }
    }
  }, []);

  const resetToAgent = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if(!ctx) return;
    
    animationStateRef.current = 'agent';
    
    const s = Math.min(canvas.clientWidth, canvas.clientHeight) * 0.8;
    const agentPath = buildAgentPath({
        x: canvas.clientWidth / 2,
        y: canvas.clientHeight / 2 - s * 0.05,
        s,
        eyeOpen: 1,
        rightArmAngle: 0,
        bob: 0
    });
    
    const agentPoints = gridRef.current.positions.filter(p => ctx.isPointInPath(agentPath, p.x, p.y, 'evenodd'));
    
    // Assign agent particles to agent shape
    for(let i = 0; i < particlesRef.current.length; i++) {
        const p = particlesRef.current[i];
        const pointIndex = i % agentPoints.length;
        p.targetX = agentPoints[pointIndex].x;
        p.targetY = agentPoints[pointIndex].y;
    }

  }, []);

  const animate = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    
    const now = Date.now();
    const agentState = agentStateRef.current;
    agentState.idlePhase += 0.02;

    // Blinking logic
    if (animationStateRef.current === 'agent' && now > agentState.nextBlink) {
      agentState.eyeOpen = 0;
      setTimeout(() => {
        agentState.eyeOpen = 1;
        agentState.nextBlink = now + 2000 + Math.random() * 5000;
      }, 150);
    }

    if (animationStateRef.current === 'agent') {
      const s = Math.min(canvas.clientWidth, canvas.clientHeight) * 0.8;
      const bob = Math.sin(agentState.idlePhase) * (s * 0.01);
      const agentPath = buildAgentPath({
          x: canvas.clientWidth / 2,
          y: canvas.clientHeight / 2 - s * 0.05,
          s,
          eyeOpen: agentState.eyeOpen,
          rightArmAngle: agentState.rightArmAngle,
          bob
      });

      const agentPoints: {x: number, y: number}[] = [];
      const rainPoints: {x: number, y: number}[] = [];
      
      gridRef.current.positions.forEach(pos => {
          if (ctx.isPointInPath(agentPath, pos.x, pos.y, 'evenodd')) {
              agentPoints.push(pos);
          } else if (pos.id % 31 < RAIN_COUNT / gridRef.current.rows) {
              rainPoints.push(pos);
          }
      });

      const agentParticleCount = particlesRef.current.length - RAIN_COUNT;

      for(let i = 0; i < particlesRef.current.length; i++) {
        const p = particlesRef.current[i];
        if (i < agentParticleCount) { // Agent particle
          const pointIndex = i % agentPoints.length;
          p.targetX = agentPoints[pointIndex].x;
          p.targetY = agentPoints[pointIndex].y;
        } else { // Rain particle
            p.targetY += 1;
            if(p.y > canvas.height) {
                p.y = Math.random() * -50;
                p.x = Math.random() * canvas.width;
                p.targetY = p.y + 1;
            }
        }
      }
    }

    particlesRef.current.forEach(p => {
      p.vx += (p.targetX - p.x) * SPRING_STRENGTH;
      p.vy += (p.targetY - p.y) * SPRING_STRENGTH;
      p.vx *= FRICTION;
      p.vy *= FRICTION;
      p.x += p.vx;
      p.y += p.vy;
      
      ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
      ctx.font = `${p.size}px "Source Code Pro"`;
      ctx.fillText(p.char, p.x, p.y);
    });

    animationFrameIdRef.current = requestAnimationFrame(animate);
  }, []);

  const waveHello = useCallback(() => {
    if (agentStateRef.current.waving) return;
    agentStateRef.current.waving = true;
    const duration = 1800;
    const startTime = Date.now();
    
    const wave = () => {
      const elapsed = Date.now() - startTime;
      const t = Math.min(1, elapsed / duration);
      agentStateRef.current.rightArmAngle = Math.sin(t * Math.PI * 6) * (Math.PI/6);
      if (t < 1) {
        requestAnimationFrame(wave);
      } else {
        agentStateRef.current.rightArmAngle = 0;
        agentStateRef.current.waving = false;
      }
    };
    requestAnimationFrame(wave);
  }, []);
  
  const setupCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    canvas.width = rect.width * dpr;
    canvas.height = rect.height * dpr;
    
    const ctx = canvas.getContext('2d');
    ctx?.scale(dpr, dpr);
    
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    const minDim = Math.min(w, h);
    gridRef.current.cell = Math.max(8, Math.floor(minDim / 80));
    gridRef.current.cols = Math.floor(w / gridRef.current.cell);
    gridRef.current.rows = Math.floor(h / gridRef.current.cell);
    gridRef.current.positions = [];
    let id = 0;
    for (let r = 0; r < gridRef.current.rows; r++) {
        for (let c = 0; c < gridRef.current.cols; c++) {
            gridRef.current.positions.push({
                x: (c + 0.5) * gridRef.current.cell,
                y: (r + 0.5) * gridRef.current.cell,
                ch: Math.random() < 0.5 ? '0' : '1',
                id: id++,
            });
        }
    }

    const PARTICLE_COUNT = gridRef.current.positions.length > 2500 ? 2500 : gridRef.current.positions.length;
    particlesRef.current = [];
    for (let i = 0; i < PARTICLE_COUNT; i++) {
      const isAgentParticle = i < PARTICLE_COUNT - RAIN_COUNT;
      particlesRef.current.push({
        x: Math.random() * canvas.width,
        y: Math.random() * canvas.height,
        vx: 0,
        vy: isAgentParticle ? 0 : Math.random() * 2 + 1,
        targetX: Math.random() * canvas.width,
        targetY: Math.random() * canvas.height,
        char: Math.random() > 0.5 ? '1' : '0',
        size: isAgentParticle ? 10 : 8,
      });
    }

    resetToAgent();
  }, [resetToAgent]);

  useEffect(() => {
    setupCanvas();
    window.addEventListener('resize', setupCanvas);
    animationFrameIdRef.current = requestAnimationFrame(animate);
    setTimeout(waveHello, 600);
    
    return () => {
      cancelAnimationFrame(animationFrameIdRef.current!);
      window.removeEventListener('resize', setupCanvas);
    };
  }, [animate, setupCanvas, waveHello]);

  useEffect(() => {
    if (symbol) {
      const canvas = canvasRef.current;
      if (!canvas) return;

      const validSymbolKey = symbol.toLowerCase() as keyof typeof symbolShapes;
      const shapeData = symbolShapes[validSymbolKey];
      
      if (shapeData) {
        animationStateRef.current = 'transitioning';
        const points = getShapePoints(shapeData, canvas.width, canvas.height);
        assignTargetsToPoints(points);
        
        setTimeout(() => {
          animationStateRef.current = 'symbol';
          setTimeout(() => {
            resetToAgent();
            setTimeout(() => {
              onAnimationComplete();
            }, TRANSITION_DURATION);
          }, SYMBOL_DISPLAY_DURATION);
        }, TRANSITION_DURATION);
      } else {
        onAnimationComplete();
      }
    }
  }, [symbol, getShapePoints, resetToAgent, onAnimationComplete, assignTargetsToPoints]);

  return <canvas ref={canvasRef} className={cn('w-full h-full absolute top-0 left-0 -z-10', className)} />;
};

export default memo(BinaryArt);


// Path builders
function buildAgentPath(params: { x: number; y: number; s: number; eyeOpen: number; rightArmAngle: number; bob: number; }) {
  const { x, y, s, eyeOpen, rightArmAngle, bob } = params;
  const p = new Path2D();

  // Head (rounded rectangle)
  const headW = 0.56 * s;
  const headH = 0.35 * s;
  const headR = 0.06 * s;
  const hx = x - headW/2;
  const hy = y - headH/2 + bob;
  roundedRect(p, hx, hy, headW, headH, headR);

  // Ears
  const earW = 0.05 * s, earH = 0.18 * s;
  roundedRect(p, hx - earW*0.9, hy + headH*0.25, earW, earH, earW*0.3);
  roundedRect(p, hx + headW*1.0, hy + headH*0.25, earW, earH, earW*0.3);

  // Antennas
  const antBaseL = { x: hx + headW*0.25, y: hy - 0.02*s };
  const antBaseR = { x: hx + headW*0.75, y: hy - 0.02*s };
  capsule(p, antBaseL.x, antBaseL.y, antBaseL.x - 0.08*s, antBaseL.y - 0.12*s, 0.008*s);
  capsule(p, antBaseR.x, antBaseR.y, antBaseR.x + 0.08*s, antBaseR.y - 0.12*s, 0.008*s);
  circle(p, antBaseL.x - 0.08*s, antBaseL.y - 0.12*s, 0.018*s);
  circle(p, antBaseR.x + 0.08*s, antBaseR.y - 0.12*s, 0.018*s);

  // Eyes (ellipses that squish into lines when blinking)
  const eyeRY = Math.max(0.5, 0.04*s*eyeOpen);
  const eyeRX = 0.05*s;
  ellipse(p, hx + headW*0.35, hy + headH*0.45, eyeRX, eyeRY);
  ellipse(p, hx + headW*0.65, hy + headH*0.45, eyeRX, eyeRY);

  // Mouth (thin rounded capsule)
  capsule(p, hx + headW*0.40, hy + headH*0.70, hx + headW*0.60, hy + headH*0.70, 0.006*s);

  // Neck + Body
  const neckW = 0.10*s, neckH = 0.05*s;
  roundedRect(p, x - neckW/2, hy + headH + 0.005*s, neckW, neckH, neckH/2);

  const bodyW = 0.40*s, bodyH = 0.30*s, bodyR = 0.06*s;
  roundedRect(p, x - bodyW/2, hy + headH + neckH + 0.02*s, bodyW, bodyH, bodyR);

  // Arms: left static, right can wave
  const armLen = 0.28*s, armThick = 0.045*s, shoulderY = hy + headH + neckH + 0.06*s;
  capsule(p, x - bodyW/2, shoulderY, x - bodyW/2 - armLen*0.9, shoulderY + 0.02*s, armThick/2);
  const shoulderX = x + bodyW/2;
  const ax2 = shoulderX + Math.cos(rightArmAngle) * armLen;
  const ay2 = shoulderY - Math.sin(rightArmAngle) * armLen * 0.9;
  capsule(p, shoulderX, shoulderY, ax2, ay2, armThick/2);

  // Legs (small blocks)
  const legW = 0.10*s, legH = 0.10*s;
  roundedRect(p, x - bodyW*0.20 - legW/2, hy + headH + neckH + bodyH + 0.02*s, legW, legH, legW*0.2);
  roundedRect(p, x + bodyW*0.20 - legW/2, hy + headH + neckH + bodyH + 0.02*s, legW, legH, legW*0.2);

  return p;
}

// Path helpers
function roundedRect(p: Path2D, x: number, y: number, w: number, h: number, r: number) {
  p.moveTo(x + r, y);
  p.lineTo(x + w - r, y);
  p.quadraticCurveTo(x + w, y, x + w, y + r);
  p.lineTo(x + w, y + h - r);
  p.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  p.lineTo(x + r, y + h);
  p.quadraticCurveTo(x, y + h, x, y + h - r);
  p.lineTo(x, y + r);
  p.quadraticCurveTo(x, y, x + r, y);
}
function circle(p: Path2D, x: number, y: number, r: number){ p.moveTo(x+r, y); p.arc(x, y, r, 0, Math.PI*2); }
function ellipse(p: Path2D, x: number, y: number, rx: number, ry: number){ p.moveTo(x+rx, y); p.ellipse(x, y, rx, ry, 0, 0, Math.PI*2); }
function capsule(p: Path2D, x1: number, y1: number, x2: number, y2: number, r: number){
  const ang = Math.atan2(y2 - y1, x2 - x1);
  const PI_HALF = Math.PI/2;
  p.moveTo(x1 + Math.cos(ang-PI_HALF)*r, y1 + Math.sin(ang-PI_HALF)*r);
  p.arc(x1, y1, r, ang - PI_HALF, ang + PI_HALF);
  p.lineTo(x2 + Math.cos(ang + PI_HALF)*r, y2 + Math.sin(ang + PI_HALF)*r);
  p.arc(x2, y2, r, ang + PI_HALF, ang - PI_HALF);
  p.closePath();
}
