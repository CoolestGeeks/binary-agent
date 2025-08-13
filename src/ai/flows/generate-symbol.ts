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
  prompt: `You are a symbol generation expert.  Given a user query, you will return a single word that represents a symbol for that query.

User Query: {{{query}}}

Symbol:`, // Just generate a single word, no explanation.
});

const generateSymbolFlow = ai.defineFlow(
  {
    name: 'generateSymbolFlow',
    inputSchema: GenerateSymbolInputSchema,
    outputSchema: GenerateSymbolOutputSchema,
  },
  async input => {
    const {output} = await symbolPrompt(input);
    return output!;
  }
);
