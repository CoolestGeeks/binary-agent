// src/ai/flows/generate-text-response.ts
'use server';
/**
 * @fileOverview A flow to generate a text response to a user query.
 *
 * - generateTextResponse - A function that takes a user query and returns a text response.
 * - GenerateTextResponseInput - The input type for the generateTextResponse function.
 * - GenerateTextResponseOutput - The return type for the generateTextResponse function.
 */

import { ai } from '@/ai/genkit';
import { z } from 'zod';

const GenerateTextResponseInputSchema = z.object({
  query: z.string().describe('The user query to generate a text response for.'),
});
export type GenerateTextResponseInput = z.infer<typeof GenerateTextResponseInputSchema>;

const GenerateTextResponseOutputSchema = z.object({
  response: z.string().describe('A concise, text-based response to the user query.'),
});
export type GenerateTextResponseOutput = z.infer<typeof GenerateTextResponseOutputSchema>;

export async function generateTextResponse(input: GenerateTextResponseInput): Promise<GenerateTextResponseOutput> {
  return generateTextResponseFlow(input);
}

const textResponsePrompt = ai.definePrompt({
  name: 'textResponsePrompt',
  input: { schema: GenerateTextResponseInputSchema },
  output: { schema: GenerateTextResponseOutputSchema },
  prompt: `You are the "Interactive Binary Agent", a cute and helpful robot. Given a user query, provide a short, clear, and friendly text-based response. Keep it concise, like a helpful tweet.

User Query: {{{query}}}

Response:`,
});

const generateTextResponseFlow = ai.defineFlow(
  {
    name: 'generateTextResponseFlow',
    inputSchema: GenerateTextResponseInputSchema,
    outputSchema: GenerateTextResponseOutputSchema,
  },
  async (input) => {
    const { output } = await textResponsePrompt(input);
    return output!;
  }
);
