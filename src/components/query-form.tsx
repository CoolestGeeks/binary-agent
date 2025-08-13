"use client";

import { useState } from 'react';
import type { FormEvent } from 'react';
import { ArrowRight, Loader2 } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { useToast } from '@/hooks/use-toast';

type QueryFormProps = {
  onSubmit: (query: string) => void;
  isLoading: boolean;
};

export function QueryForm({ onSubmit, isLoading }: QueryFormProps) {
  const [query, setQuery] = useState('');
  const { toast } = useToast();

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!query.trim()) {
      return;
    }
    if (isLoading) return;
    onSubmit(query);
    setQuery('');
  };

  return (
    <form onSubmit={handleSubmit} className="relative flex w-full max-w-lg items-center">
      <Input
        type="text"
        placeholder="Ask anything..."
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        disabled={isLoading}
        className="h-12 flex-1 appearance-none rounded-xl border border-white/15 bg-[#070707] px-4 pr-28 text-base text-white placeholder:text-white/40 focus:border-white/30 focus:outline-none focus:ring-0"
      />
      <Button 
        type="submit" 
        disabled={isLoading} 
        className="absolute right-2 h-9 w-20 rounded-lg bg-[#0d0d0d] text-white border border-white/25 hover:bg-white/5 active:bg-white/10"
        aria-label="Submit"
      >
        {isLoading ? (
          <Loader2 className="animate-spin" />
        ) : (
          <>
            Ask
            <ArrowRight className="ml-2 h-4 w-4" />
          </>
        )}
      </Button>
    </form>
  );
}
