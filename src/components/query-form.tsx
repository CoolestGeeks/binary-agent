"use client";

import { useState } from 'react';
import type { FormEvent } from 'react';
import { ArrowRight, Loader } from 'lucide-react';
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
      toast({
        title: "Please enter a query.",
        description: "You need to ask me something so I can respond!",
        variant: "destructive",
      })
      return;
    }
    if (isLoading) return;
    onSubmit(query);
  };

  return (
    <form onSubmit={handleSubmit} className="flex w-full max-w-lg items-center space-x-2">
      <Input
        type="text"
        placeholder="e.g., What is a neural network?"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        disabled={isLoading}
        className="flex-1 bg-muted/50 border-primary/20 focus-visible:ring-primary/50 text-base"
      />
      <Button type="submit" disabled={isLoading} className="w-28">
        {isLoading ? (
          <Loader className="animate-spin" />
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
