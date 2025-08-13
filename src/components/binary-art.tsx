"use client";

import React, { useRef, useEffect, useCallback, memo } from 'react';
import { cn } from '@/lib/utils';
import { symbolShapes } from './binary-art-shapes';
import type { GenerateSpeechOutput } from '@/ai/flows/generate-speech';

type BinaryArtProps = {
  className?: string;
  symbol?: string | null;
  onAnimationComplete: () => void;
  audioRef: React.RefObject<HTMLAudioElement>;
  wordTimings: GenerateSpeechOutput['timings'];
};

const RAIN_COUNT = 150;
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
  alpha: number;
  pulse: number;
}

const BinaryArt: React.FC<BinaryArtProps> = ({ className, symbol, onAnimationComplete, audioRef, wordTimings }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const particlesRef = useRef<Particle[]>([]);
  const animationFrameIdRef = useRef<number>();
  const animationStateRef = useRef<'agent' | 'symbol' | 'transitioning' | 'wave'>('agent');
  
  const agentStateRef = useRef({
    idlePhase: 0,
    eyeOpen: 1,
    rightArmAngle: 0,
    waving: false,
    nextBlink: 0,
    talking: false,
  });

  const getShapePoints = useCallback((shape: number[][], canvasWidth: number, canvasHeight: number) => {
    if (!shape || shape.length === 0) return [];
    const shapeHeight = shape.length;
    const shapeWidth = shape[0].length;
    const aspectRatio = shapeWidth / shapeHeight;

    let renderWidth = canvasWidth * 0.5;
    let renderHeight = renderWidth / aspectRatio;

    if (renderHeight > canvasHeight * 0.7) {
      renderHeight = canvasHeight * 0.7;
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
            x: startX + x * cellWidth + (Math.random() - 0.5) * cellWidth * 0.8,
            y: startY + y * cellHeight + (Math.random() - 0.5) * cellHeight * 0.8,
          });
        }
      }
    }
    return points;
  }, []);

  const assignTargetsToPoints = useCallback((points: { x: number; y: number }[]) => {
      const availableParticles = particlesRef.current.filter(p => p.alpha > 0);
      const numPoints = Math.min(points.length, availableParticles.length);

      for (let i = 0; i < numPoints; i++) {
        const particle = availableParticles[i];
        const target = points[i];
        particle.targetX = target.x;
        particle.targetY = target.y;
      }
      
      // Hide unused particles
      for (let i = numPoints; i < availableParticles.length; i++) {
        const particle = availableParticles[i];
        particle.targetX = particle.x;
        particle.targetY = canvasRef.current!.height + 50; // Move off-screen
      }
  }, []);

  const resetToAgent = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    animationStateRef.current = 'agent';
    
    const agentPoints = getShapePoints(symbolShapes.agent, canvas.width, canvas.height);
    
    particlesRef.current.forEach((p, i) => {
      if (i < agentPoints.length) {
        const target = agentPoints[i];
        p.targetX = target.x;
        p.targetY = target.y;
      } else {
        // This is a rain particle
        p.targetX = p.x;
        p.targetY = p.y + Math.random() * canvas.height;
      }
    });

  }, [getShapePoints]);
  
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
    if (animationStateRef.current === 'agent' && !agentState.talking && now > agentState.nextBlink) {
        agentState.eyeOpen = 0;
        setTimeout(() => {
            agentState.eyeOpen = 1;
            agentState.nextBlink = now + 2000 + Math.random() * 5000;
        }, 150);
    }
    
    if (animationStateRef.current === 'agent') {
        const bob = agentState.talking ? 0 : Math.sin(agentState.idlePhase) * 5;
        const agentPoints = getShapePoints(symbolShapes.agent, canvas.width, canvas.height);
        
        let agentPointIndex = 0;
        particlesRef.current.forEach((p, i) => {
            if (i < agentPoints.length) { // Agent particle
                const target = agentPoints[agentPointIndex % agentPoints.length];
                p.targetX = target.x;
                p.targetY = target.y + bob;
                agentPointIndex++;
            } else { // Rain particle
                p.y += p.vy;
                if(p.y > canvas.height + 20) {
                    p.y = -20;
                    p.x = Math.random() * canvas.width;
                }
                p.targetX = p.x;
                p.targetY = p.y;
            }
        });
    }

    particlesRef.current.forEach(p => {
      p.vx += (p.targetX - p.x) * SPRING_STRENGTH;
      p.vy += (p.targetY - p.y) * SPRING_STRENGTH;
      p.vx *= FRICTION;
      p.vy *= FRICTION;
      p.x += p.vx;
      p.y += p.vy;
      
      if (p.pulse > 0) {
        p.pulse -= 0.05;
      }
      const alpha = p.alpha + p.pulse * 0.5;
      
      ctx.fillStyle = `rgba(255, 255, 255, ${Math.min(1, alpha)})`;
      ctx.font = `${p.size + p.pulse * 4}px "Source Code Pro"`;
      ctx.fillText(p.char, p.x, p.y);
    });

    animationFrameIdRef.current = requestAnimationFrame(animate);
  }, [getShapePoints]);

  const waveHello = useCallback(() => {
    if (agentStateRef.current.waving) return;
    animationStateRef.current = 'wave';
    agentStateRef.current.waving = true;
    const duration = 1800;
    const startTime = Date.now();
    
    const wave = () => {
      const elapsed = Date.now() - startTime;
      const t = Math.min(1, elapsed / duration);
      
      // Manually animate arm within agent shape
      const agentPoints = getShapePoints(symbolShapes.agent, canvasRef.current!.width, canvasRef.current!.height);
      const armPoints = getShapePoints(symbolShapes.wave, canvasRef.current!.width, canvasRef.current!.height);

      const waveAngle = Math.sin(t * Math.PI * 4) * (Math.PI/8);

      let agentIndex = 0;
      let armIndex = 0;
      for(let i=0; i<particlesRef.current.length; i++){
        const p = particlesRef.current[i];
        if (i < agentPoints.length - armPoints.length) {
          p.targetX = agentPoints[agentIndex].x;
          p.targetY = agentPoints[agentIndex].y;
          agentIndex++;
        } else if (i < agentPoints.length) {
            const armBase = agentPoints[agentPoints.length - armPoints.length];
            const originalPoint = armPoints[armIndex];
            const dx = originalPoint.x - armBase.x;
            const dy = originalPoint.y - armBase.y;
            p.targetX = armBase.x + dx * Math.cos(waveAngle) - dy * Math.sin(waveAngle);
            p.targetY = armBase.y + dx * Math.sin(waveAngle) + dy * Math.cos(waveAngle);
            armIndex++;
        }
      }

      if (t < 1) {
        requestAnimationFrame(wave);
      } else {
        agentStateRef.current.rightArmAngle = 0;
        agentStateRef.current.waving = false;
        animationStateRef.current = 'agent';
        resetToAgent();
        onAnimationComplete();
      }
    };
    wave();
  }, [getShapePoints, onAnimationComplete, resetToAgent]);
  
  const setupCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    canvas.width = rect.width * dpr;
    canvas.height = rect.height * dpr;
    
    const ctx = canvas.getContext('2d');
    ctx?.scale(dpr, dpr);
    
    const agentPoints = getShapePoints(symbolShapes.agent, canvas.width, canvas.height);
    const PARTICLE_COUNT = agentPoints.length + RAIN_COUNT;

    particlesRef.current = [];
    for (let i = 0; i < PARTICLE_COUNT; i++) {
      const isAgentParticle = i < agentPoints.length;
      particlesRef.current.push({
        x: Math.random() * canvas.width,
        y: Math.random() * canvas.height,
        vx: 0,
        vy: isAgentParticle ? 0 : Math.random() * 0.5 + 0.2,
        targetX: Math.random() * canvas.width,
        targetY: Math.random() * canvas.height,
        char: Math.random() > 0.5 ? '1' : '0',
        size: isAgentParticle ? 10 : 8,
        alpha: isAgentParticle ? 0.8 : Math.random() * 0.2 + 0.05,
        pulse: 0,
      });
    }

    resetToAgent();
  }, [resetToAgent, getShapePoints]);

  useEffect(() => {
    setupCanvas();
    window.addEventListener('resize', setupCanvas);
    animationFrameIdRef.current = requestAnimationFrame(animate);
    
    return () => {
      cancelAnimationFrame(animationFrameIdRef.current!);
      window.removeEventListener('resize', setupCanvas);
    };
  }, [animate, setupCanvas]);

  useEffect(() => {
    if (!symbol) return;
    const canvas = canvasRef.current;
    if (!canvas) return;

    if (symbol === 'wave') {
        waveHello();
        return;
    }
    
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
        // If symbol is not found, just complete the animation
        onAnimationComplete();
    }
  }, [symbol, getShapePoints, resetToAgent, onAnimationComplete, assignTargetsToPoints, waveHello]);
  
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio || !wordTimings.length) return;

    let currentWordIndex = -1;
    const agentParticles = particlesRef.current.filter(p => p.alpha > 0.5);

    const onTimeUpdate = () => {
      const currentTime = audio.currentTime;
      const wordIndex = wordTimings.findIndex(
        (w) => currentTime >= w.startTime && currentTime <= w.endTime
      );
      
      if (wordIndex !== -1 && wordIndex !== currentWordIndex) {
        currentWordIndex = wordIndex;
        // Pulse a random subset of agent particles
        const particlesToPulse = Math.floor(agentParticles.length * 0.2);
        for(let i=0; i < particlesToPulse; i++){
          const pIndex = Math.floor(Math.random() * agentParticles.length);
          agentParticles[pIndex].pulse = 1;
        }
      }
    };
    
    const onPlay = () => { agentStateRef.current.talking = true; };
    const onEnded = () => { agentStateRef.current.talking = false; };

    audio.addEventListener('timeupdate', onTimeUpdate);
    audio.addEventListener('play', onPlay);
    audio.addEventListener('playing', onPlay);
    audio.addEventListener('ended', onEnded);
    audio.addEventListener('pause', onEnded);

    return () => {
      audio.removeEventListener('timeupdate', onTimeUpdate);
      audio.removeEventListener('play', onPlay);
      audio.removeEventListener('playing', onPlay);
      audio.removeEventListener('ended', onEnded);
      audio.removeEventListener('pause', onEnded);
    };

  }, [audioRef, wordTimings]);


  return <canvas ref={canvasRef} className={cn('w-full h-full absolute top-0 left-0 -z-10', className)} />;
};

export default memo(BinaryArt);
