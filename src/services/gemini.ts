import { GoogleGenAI, Type } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || "" });

export interface VocabWord {
  word: string;
  definition: string;
  example: string;
}

export interface EntrepreneurshipLesson {
  step: number;
  title: string;
  content: string;
  actionItem: string;
}

export interface EnglishPrompt {
  topic: string;
  questions: string[];
  tips: string[];
}

export const geminiService = {
  async getDailyVocab(): Promise<VocabWord[]> {
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: "Generate 5 interesting vocabulary words to learn today. Include their definitions and an example sentence for each.",
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              word: { type: Type.STRING },
              definition: { type: Type.STRING },
              example: { type: Type.STRING },
            },
            required: ["word", "definition", "example"],
          },
        },
      },
    });
    return JSON.parse(response.text || "[]");
  },

  async getEntrepreneurshipLesson(currentStep: number): Promise<EntrepreneurshipLesson> {
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: `Provide a step-by-step entrepreneurship lesson for step ${currentStep}. Focus on practical, actionable advice for a beginner.`,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            step: { type: Type.INTEGER },
            title: { type: Type.STRING },
            content: { type: Type.STRING },
            actionItem: { type: Type.STRING },
          },
          required: ["step", "title", "content", "actionItem"],
        },
      },
    });
    return JSON.parse(response.text || "{}");
  },

  async getEnglishSpeakingPrompt(): Promise<EnglishPrompt> {
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: "Generate a daily English speaking practice prompt. Include a topic, 3-4 discussion questions, and some tips for better speaking.",
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            topic: { type: Type.STRING },
            questions: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
            tips: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
          },
          required: ["topic", "questions", "tips"],
        },
      },
    });
    return JSON.parse(response.text || "{}");
  },
};
