// src/ai/flows/generate-symbol.ts
'use server';
/**
 * @fileOverview A flow to generate a symbolic representation of a concept using the Gemini API.
 *
 * - generateSymbol - A function that takes a user query and returns a symbolic representation.
 * - GenerateSymbolInput - The input type for the generateSymbol function.
 * - GenerateSymbolOutput - The return type for the generateSymbol function.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';

const GenerateSymbolInputSchema = z.object({
  query: z.string().describe('The user query to generate a symbolic representation for.'),
});
export type GenerateSymbolInput = z.infer<typeof GenerateSymbolInputSchema>;

const GenerateSymbolOutputSchema = z.object({
  symbolDescription: z.string().describe('A single-word description of a symbol representing the query.'),
});
export type GenerateSymbolOutput = z.infer<typeof GenerateSymbolOutputSchema>;

export async function generateSymbol(input: GenerateSymbolInput): Promise<GenerateSymbolOutput> {
  return generateSymbolFlow(input);
}

const symbolPrompt = ai.definePrompt({
  name: 'symbolPrompt',
  input: {schema: GenerateSymbolInputSchema},
  output: {schema: GenerateSymbolOutputSchema},
  prompt: `You are a symbol generation expert. Return only one lowercase word naming a simple 2D icon representing the core concept. Valid options: lightbulb, cloud, wifi, globe, lock, brain, chip. If no simple icon fits, return 'none'. Output exactly one word.

User Query: {{{query}}}

Symbol:`,
});

const generateSymbolFlow = ai.defineFlow(
  {
    name: 'generateSymbolFlow',
    inputSchema: GenerateSymbolInputSchema,
    outputSchema: GenerateSymbolOutputSchema,
  },
  async input => {
    const {output} = await symbolPrompt(input);
    let symbol = (output!.symbolDescription || '').toLowerCase().match(/(lightbulb|cloud|wifi|globe|lock|brain|chip|idea|connect)/);
    
    const symbolMap: Record<string, string> = {
        lightbulb: 'idea',
        wifi: 'connect'
    };

    let finalSymbol = symbol ? symbol[1] : 'none';
    if(finalSymbol in symbolMap) {
        finalSymbol = symbolMap[finalSymbol];
    }

    return { symbolDescription: finalSymbol };
  }
);
