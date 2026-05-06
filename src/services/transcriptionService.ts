/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { GoogleGenAI, Type } from "@google/genai";

export interface TranscriptWord {
  word: string;
  start: number; // in seconds
  end: number;   // in seconds
}

export interface TranscriptionResult {
  transcript: string;
  words: TranscriptWord[];
}

export class TranscriptionService {
  private ai: GoogleGenAI | null = null;
  private provider: string;

  constructor() {
    this.provider = import.meta.env.VITE_TRANSCRIPTION_PROVIDER || "gemini";
    
    if (this.provider === "gemini") {
      const apiKey = import.meta.env.VITE_GEMINI_API_KEY || process.env.GEMINI_API_KEY;
      if (!apiKey) {
        console.warn("GEMINI_API_KEY is not set.");
      } else {
        this.ai = new GoogleGenAI({ apiKey });
      }
    }
  }

  async transcribeAudio(base64Audio: string, mimeType: string): Promise<TranscriptionResult> {
    if (this.provider === "openai_compatible") {
      return this.transcribeWithCustomEndpoint(base64Audio, mimeType);
    }
    return this.transcribeWithGemini(base64Audio, mimeType);
  }

  private async transcribeWithGemini(base64Audio: string, mimeType: string): Promise<TranscriptionResult> {
    if (!this.ai) throw new Error("Gemini AI not initialized. Check API Key.");
    
    const prompt = `Transcribe this audio file for a Naval-style text video. 
    Return the transcription in JSON format with an array of words, where each word has its approximate 'start' and 'end' timestamps in seconds.
    The goal is to sync the text appearing on screen with the voice.
    
    Format:
    {
      "transcript": "full text here",
      "words": [
        { "word": "Hello", "start": 0.5, "end": 0.8 },
        ...
      ]
    }`;

    const response = await this.ai.models.generateContent({
      model: "gemini-1.5-flash",
      contents: [
        {
          parts: [
            { text: prompt },
            {
              inlineData: {
                mimeType,
                data: base64Audio,
              },
            },
          ],
        },
      ],
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            transcript: { type: Type.STRING },
            words: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  word: { type: Type.STRING },
                  start: { type: Type.NUMBER },
                  end: { type: Type.NUMBER },
                },
                required: ["word", "start", "end"],
              },
            },
          },
          required: ["transcript", "words"],
        },
      },
    });

    const result = JSON.parse(response.text || "{}");
    return result as TranscriptionResult;
  }

  private async transcribeWithCustomEndpoint(base64Audio: string, mimeType: string): Promise<TranscriptionResult> {
    const baseUrl = import.meta.env.VITE_CUSTOM_API_BASE_URL;
    const apiKey = import.meta.env.VITE_CUSTOM_API_KEY;
    const model = import.meta.env.VITE_CUSTOM_MODEL_NAME || "qwen2-audio";

    // Note: Most local LLMs via OpenAI API don't support direct audio bits in ChatCompletion yet 
    // unless they use specific multimodal extensions. 
    // This implementation assumes a multimodal capable local endpoint.
    const response = await fetch(`${baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${apiKey}`
      },
      body: JSON.stringify({
        model: model,
        messages: [
          {
            role: "user",
            content: [
              { type: "text", text: "Transcribe this audio to JSON with word-level timestamps {transcript: string, words: {word, start, end}[]}" },
              { type: "input_audio", input_audio: { data: base64Audio, format: mimeType.split('/')[1] } }
            ]
          }
        ],
        response_format: { type: "json_object" }
      })
    });

    const data = await response.json();
    return JSON.parse(data.choices[0].message.content) as TranscriptionResult;
  }
}
