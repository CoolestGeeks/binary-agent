"use client";

import React, { useRef, useEffect, useCallback, memo } from 'react';
import { cn } from '@/lib/utils';
import { agentShapes, symbolShapes } from './binary-art-shapes';

type BinaryArtProps = {
  className?: string;
  symbol?: string | null;
  onAnimationComplete: () => void;
};

const PARTICLE_COUNT = 3000;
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
  isAgent: boolean;
  size: number;
}

const BinaryArt: React.FC<BinaryArtProps> = ({ className, symbol, onAnimationComplete }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const particlesRef = useRef<Particle[]>([]);
  const animationFrameIdRef = useRef<number>();
  const animationStateRef = useRef<'agent' | 'symbol' | 'transitioning'>('agent');
  const currentStateRef = useRef<'idle' | 'blinking' | 'waving'>('idle');
  const lastBlinkTimeRef = useRef(0);
  const nextBlinkIntervalRef = useRef(0);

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

  const assignTargets = useCallback((points: { x: number; y: number }[], isRaining: boolean = false) => {
    const agentParticles = particlesRef.current.filter(p => p.isAgent);
    const rainParticles = particlesRef.current.filter(p => !p.isAgent);

    for (let i = 0; i < agentParticles.length; i++) {
      const particle = agentParticles[i];
      if (points.length > 0) {
        const target = points[i % points.length];
        particle.targetX = target.x + (Math.random() - 0.5) * 5;
        particle.targetY = target.y + (Math.random() - 0.5) * 5;
      }
    }
    
    if (isRaining) {
      rainParticles.forEach(p => {
        p.targetX = p.x;
        p.targetY = window.innerHeight + 20;
      });
    }
  }, []);

  const resetToAgent = useCallback(() => {
    if (!canvasRef.current) return;
    const canvas = canvasRef.current;
    animationStateRef.current = 'agent';
    const agentShapeKey = currentStateRef.current as keyof typeof agentShapes;
    const agentPoints = getShapePoints(agentShapes[agentShapeKey], canvas.width, canvas.height);
    assignTargets(agentPoints, true);
  }, [assignTargets, getShapePoints]);

  const animate = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    
    particlesRef.current.forEach(p => {
      // Update velocity
      p.vx += (p.targetX - p.x) * SPRING_STRENGTH;
      p.vy += (p.targetY - p.y) * SPRING_STRENGTH;
      
      // Apply friction
      p.vx *= FRICTION;
      p.vy *= FRICTION;
      
      // Update position
      p.x += p.vx;
      p.y += p.vy;

      // Matrix rain logic
      if (!p.isAgent && p.y > canvas.height) {
        p.y = Math.random() * -50;
        p.x = Math.random() * canvas.width;
      }
      
      ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
      ctx.font = `${p.size}px "Source Code Pro"`;
      ctx.fillText(p.char, p.x, p.y);
    });

    animationFrameIdRef.current = requestAnimationFrame(animate);
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    canvas.width = rect.width * dpr;
    canvas.height = rect.height * dpr;
    
    const ctx = canvas.getContext('2d');
    ctx?.scale(dpr, dpr);

    particlesRef.current = [];
    for (let i = 0; i < PARTICLE_COUNT; i++) {
      const isAgent = i < (PARTICLE_COUNT - RAIN_COUNT);
      particlesRef.current.push({
        x: Math.random() * canvas.width,
        y: Math.random() * canvas.height,
        vx: 0,
        vy: isAgent ? 0 : Math.random() * 2 + 1,
        targetX: 0,
        targetY: 0,
        char: Math.random() > 0.5 ? '1' : '0',
        isAgent,
        size: isAgent ? 10 : 8,
      });
    }

    // Initial animations
    currentStateRef.current = 'waving';
    resetToAgent();
    setTimeout(() => {
      currentStateRef.current = 'idle';
      resetToAgent();
      lastBlinkTimeRef.current = Date.now();
      nextBlinkIntervalRef.current = Math.random() * 5000 + 2000;
    }, 2000);
    
    animationFrameIdRef.current = requestAnimationFrame(animate);
    
    const handleResize = () => {
        // Debounced resize logic
        const dpr = window.devicePixelRatio || 1;
        const rect = canvas.getBoundingClientRect();
        canvas.width = rect.width * dpr;
        canvas.height = rect.height * dpr;
        ctx?.scale(dpr, dpr);
        resetToAgent();
    };
    window.addEventListener('resize', handleResize);

    const blinkInterval = setInterval(() => {
      if (animationStateRef.current === 'agent' && Date.now() - lastBlinkTimeRef.current > nextBlinkIntervalRef.current) {
        currentStateRef.current = 'blinking';
        resetToAgent();
        setTimeout(() => {
          currentStateRef.current = 'idle';
          resetToAgent();
          lastBlinkTimeRef.current = Date.now();
          nextBlinkIntervalRef.current = Math.random() * 5000 + 2000;
        }, 300);
      }
    }, 100);

    return () => {
      cancelAnimationFrame(animationFrameIdRef.current!);
      window.removeEventListener('resize', handleResize);
      clearInterval(blinkInterval);
    };
  }, [animate, resetToAgent]);

  useEffect(() => {
    if (symbol) {
      const canvas = canvasRef.current;
      if (!canvas) return;

      const validSymbolKey = symbol.toLowerCase() as keyof typeof symbolShapes;
      const shapeData = symbolShapes[validSymbolKey];
      
      if (shapeData) {
        animationStateRef.current = 'transitioning';
        const points = getShapePoints(shapeData, canvas.width, canvas.height);
        
        // All particles coalesce
        for (let i = 0; i < particlesRef.current.length; i++) {
            const particle = particlesRef.current[i];
            const target = points[i % points.length];
            particle.targetX = target.x + (Math.random() - 0.5) * 5;
            particle.targetY = target.y + (Math.random() - 0.5) * 5;
        }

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
        // Symbol not found, just proceed
        onAnimationComplete();
      }
    }
  }, [symbol, getShapePoints, resetToAgent, onAnimationComplete]);

  return <canvas ref={canvasRef} className={cn('w-full h-full absolute top-0 left-0 -z-10', className)} />;
};

export default memo(BinaryArt);
