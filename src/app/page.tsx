"use client";

import { useState, useCallback } from 'react';
import { generateSymbol } from '@/ai/flows/generate-symbol';
import { generateTextResponse } from '@/ai/flows/generate-text-response';
import { useToast } from '@/hooks/use-toast';

import { QueryForm } from '@/components/query-form';
import BinaryArt from '@/components/binary-art';
import { Card, CardContent } from '@/components/ui/card';

export default function Home() {
  const [isLoading, setIsLoading] = useState(false);
  const [textResponse, setTextResponse] = useState("Hello! I'm the Binary Agent, your creative partner in exploring ideas. Ask me anything, and I'll not only tell you about it but show you what it looks like in the language of machines. What concept shall we visualize today?");
  const [currentSymbol, setCurrentSymbol] = useState<string | null>(null);
  const { toast } = useToast();

  const handleQuerySubmit = useCallback(async (query: string) => {
    setIsLoading(true);
    setTextResponse('...');
    setCurrentSymbol(null);

    try {
      const [symbolResult, textResult] = await Promise.all([
        generateSymbol({ query }),
        generateTextResponse({ query }),
      ]);

      setTextResponse(textResult.response);
      const symbolName = symbolResult.symbolDescription.toLowerCase().split(' ')[0].replace(/[^a-z]/gi, '');
      setCurrentSymbol(symbolName);
    } catch (error) {
      console.error("AI Error:", error);
      setTextResponse("I seem to have a short circuit in my logic. Could you try asking in a different way?");
      toast({
        title: "AI Error",
        description: "There was an issue communicating with the AI. Please try again.",
        variant: "destructive"
      });
      setIsLoading(false);
    }
  }, [toast]);

  const handleAnimationComplete = useCallback(() => {
    setIsLoading(false);
  }, []);

  return (
    <main className="flex h-screen w-full flex-col items-center justify-center p-4 sm:p-8 overflow-hidden">
      <div className="absolute inset-0">
        <BinaryArt
          symbol={currentSymbol}
          onAnimationComplete={handleAnimationComplete}
        />
      </div>
      
      <div className="relative z-10 flex flex-col items-center justify-end h-full w-full max-w-4xl space-y-8">
        <div className="flex-grow flex items-center justify-center">
            {textResponse && (
                <Card className="max-w-2xl bg-black/50 backdrop-blur-sm border-primary/20">
                    <CardContent className="p-6 text-center text-lg leading-relaxed">
                        <p>{textResponse}</p>
                    </CardContent>
                </Card>
            )}
        </div>

        <div className="w-full pb-4">
            <QueryForm onSubmit={handleQuerySubmit} isLoading={isLoading} />
        </div>
      </div>
    </main>
  );
}
