"use client";

import { useState, useCallback, useRef } from 'react';
import { generateSymbol } from '@/ai/flows/generate-symbol';
import { generateTextResponse } from '@/ai/flows/generate-text-response';
import { generateSpeech } from '@/ai/flows/generate-speech';
import type { GenerateSpeechOutput } from '@/ai/flows/generate-speech';
import { useToast } from '@/hooks/use-toast';

import { QueryForm } from '@/components/query-form';
import BinaryArt from '@/components/binary-art';

export default function Home() {
  const [isLoading, setIsLoading] = useState(false);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [currentSymbol, setCurrentSymbol] = useState<string | null>(null);
  const [wordTimings, setWordTimings] = useState<GenerateSpeechOutput['timings']>([]);
  const { toast } = useToast();
  const audioRef = useRef<HTMLAudioElement>(null);
  const [isAnimationComplete, setIsAnimationComplete] = useState(true);

  const handleQuerySubmit = useCallback(async (query: string) => {
    setIsLoading(true);
    setCurrentSymbol(null);
    setAudioUrl(null);
    setWordTimings([]);
    setIsAnimationComplete(false);

    try {
      if (query.toLowerCase().trim() === 'hello') {
        setCurrentSymbol('wave'); // Special symbol to trigger wave
        setIsLoading(false);
        return;
      }

      const textResultPromise = generateTextResponse({ query });
      const symbolResultPromise = generateSymbol({ query });
      
      const [textResult, symbolResult] = await Promise.all([textResultPromise, symbolResultPromise]);
      
      const speechResult = await generateSpeech({ text: textResult.response });

      const symbolName = symbolResult.symbolDescription.toLowerCase().split(' ')[0].replace(/[^a-z]/gi, '');
      setCurrentSymbol(symbolName);
      setAudioUrl(speechResult.audioDataUri);
      setWordTimings(speechResult.timings);

    } catch (error) {
      console.error("AI Error:", error);
      toast({
        title: "AI Error",
        description: "There was an issue communicating with the AI. Please try again.",
        variant: "destructive"
      });
      setIsLoading(false);
      setIsAnimationComplete(true);
    }
  }, [toast]);
  
  const handleAnimationComplete = useCallback(() => {
    setIsLoading(false);
    setIsAnimationComplete(true);
    if (audioRef.current) {
      audioRef.current.play().catch(e => console.error("Audio play failed", e));
    }
  }, []);

  return (
    <main className="flex h-screen w-full flex-col items-center justify-center p-4 sm:p-8 overflow-hidden">
      <div className="absolute inset-0">
        <BinaryArt
          symbol={currentSymbol}
          onAnimationComplete={handleAnimationComplete}
          audioRef={audioRef}
          wordTimings={wordTimings}
        />
      </div>
      
      <div className="relative z-10 flex flex-col items-center justify-end h-full w-full max-w-4xl space-y-4">
        <div className="flex-grow flex items-center justify-center">
            {isLoading && (
                <p className="text-white/50">Thinking...</p>
            )}
        </div>
        
        {audioUrl && (
          <audio ref={audioRef} src={audioUrl} />
        )}

        <div className="w-full pb-4">
            <QueryForm onSubmit={handleQuerySubmit} isLoading={isLoading} />
        </div>
      </div>
    </main>
  );
}
