import { GoogleGenAI, Modality } from "@google/genai";

const getAI = () => {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    console.warn('GEMINI_API_KEY is not defined. AI features will not work.');
    return null;
  }
  return new GoogleGenAI({ apiKey });
};

const ai = getAI();


export interface VoiceConfig {
  voiceName: string;
}

export const VOICES = [
  { id: 'Puck', name: 'Puck (Masculina)', gender: 'Masculina' },
  { id: 'Charon', name: 'Charon (Masculina)', gender: 'Masculina' },
  { id: 'Kore', name: 'Kore (Femenina)', gender: 'Femenina' },
  { id: 'Fenrir', name: 'Fenrir (Masculina)', gender: 'Masculina' },
  { id: 'Aoede', name: 'Aoede (Femenina)', gender: 'Femenina' },
];

export const LANGUAGES = [
  { id: 'en', name: 'English' },
  { id: 'es', name: 'Español' },
];

export const EMOTIONS = [
  { id: 'neutral', name: { en: 'Neutral', es: 'Neutral' } },
  { id: 'excited', name: { en: 'Excited', es: 'Entusiasmado' } },
  { id: 'professional', name: { en: 'Professional', es: 'Profesional' } },
  { id: 'serious', name: { en: 'Serious', es: 'Serio' } },
  { id: 'whisper', name: { en: 'Whisper', es: 'Susurro' } },
  { id: 'emotional', name: { en: 'Emotional', es: 'Emotivo' } },
];

/**
 * Optimizes text for speech using Gemini 3 Flash.
 * Adds prosody markers like [pause], [emphasis], etc.
 */
export async function enhanceTextForSpeech(text: string, languageId: string = 'en', emotionId: string = 'neutral'): Promise<string> {
  const lang = LANGUAGES.find(l => l.id === languageId) || LANGUAGES[0];
  const emotion = EMOTIONS.find(e => e.id === emotionId) || EMOTIONS[0];
  
  const emotionStr = emotion.id !== 'neutral' ? `with an ${emotion.name.en} tone` : '';
  
  const prompt = languageId === 'es' 
    ? `Actúa como un experto en locución y guionismo. 
Toma el siguiente texto en Español y optimízalo para ser leído por una IA de síntesis de voz ${emotionId !== 'neutral' ? `con un tono ${emotion.name.es}` : ''}. 
Añade anotaciones de prosodia naturales en Español entre corchetes, como [pausa], [énfasis], [entusiasmo], [serio], [susurro] según el contexto.
El objetivo es que la locución suene humana, dinámica y profesional.
Devuelve SOLO el texto resultante con las anotaciones, sin explicaciones adicionales.

TEXTO ORIGINAL:
${text}`
    : `Act as a voice-over and scriptwriting expert.
Take the following text in English and optimize it for a text-to-speech AI ${emotionStr}.
Add natural prosody annotations in English between brackets, such as [pause], [emphasis], [excitement], [serious], [whisper] depending on the context.
The goal is to make the narration sound human, dynamic, and professional.
Return ONLY the resulting text with the annotations, without additional explanations.

ORIGINAL TEXT:
${text}`;

  if (!ai) {
    throw new Error('AI engine not initialized. Please check your API key.');
  }

  const response = await ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: [{ role: 'user', parts: [{ text: prompt }] }],
  });


  return response.text?.trim() || text;
}

/**
 * Generates audio using Gemini 3.1 Flash TTS.
 */
export async function generateSpeech(text: string, voiceName: string): Promise<Blob> {
  if (!ai) {
    throw new Error('AI engine not initialized. Please check your API key.');
  }

  const response = await ai.models.generateContent({
    model: "gemini-3.1-flash-tts-preview",
    contents: [{ parts: [{ text }] }],

    config: {
      responseModalities: [Modality.AUDIO],
      speechConfig: {
        voiceConfig: {
          prebuiltVoiceConfig: { voiceName },
        },
      },
    },
  });

  const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
  if (!base64Audio) {
    throw new Error('No se recibió audio de la API de Gemini.');
  }

  // Gemini returns raw PCM 16-bit at 24kHz.
  const binaryString = atob(base64Audio);
  const len = binaryString.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }

  return createWavBlob(bytes, 24000);
}

/**
 * Wraps raw PCM data in a WAV header.
 */
function createWavBlob(pcmData: Uint8Array, sampleRate: number): Blob {
  const dataSize = pcmData.length;
  const header = new ArrayBuffer(44);
  const view = new DataView(header);

  // RIFF identifier
  writeString(view, 0, 'RIFF');
  // RIFF chunk length
  view.setUint32(4, 36 + dataSize, true);
  // RIFF type
  writeString(view, 8, 'WAVE');
  // format chunk identifier
  writeString(view, 12, 'fmt ');
  // format chunk length
  view.setUint32(16, 16, true);
  // sample format (raw)
  view.setUint16(20, 1, true);
  // channel count
  view.setUint16(22, 1, true); // Mono
  // sample rate
  view.setUint32(24, sampleRate, true);
  // byte rate (sample rate * block align)
  view.setUint32(28, sampleRate * 2, true);
  // block align (channel count * bytes per sample)
  view.setUint16(32, 2, true);
  // bits per sample
  view.setUint16(34, 16, true);
  // data chunk identifier
  writeString(view, 36, 'data');
  // data chunk length
  view.setUint32(40, dataSize, true);

  const wavData = new Uint8Array(44 + dataSize);
  wavData.set(new Uint8Array(header), 0);
  wavData.set(pcmData, 44);

  return new Blob([wavData], { type: 'audio/wav' });
}

function writeString(view: DataView, offset: number, string: string) {
  for (let i = 0; i < string.length; i++) {
    view.setUint8(offset + i, string.charCodeAt(i));
  }
}
