import { GoogleGenAI, Type } from "@google/genai";
import { Interaction } from "../types";

// Helper to ensure we have a client. 
// Note: In a real Veo flow, we need to handle key selection dynamically, 
// but for standard generation, we use process.env.API_KEY.
const getClient = () => {
  const apiKey = process.env.API_KEY;
  if (!apiKey) {
    console.warn("API Key not found in environment, make sure to select one if using Veo.");
  }
  return new GoogleGenAI({ apiKey: apiKey || 'dummy-key-for-init' });
};

export const generatePhonicsQuiz = async (context: string): Promise<Omit<Interaction, 'id' | 'timestamp'>[]> => {
  const ai = getClient();
  
  // Using flash for fast text generation
  const modelId = "gemini-3-flash-preview"; 

  const prompt = `
    You are an expert early childhood educator. 
    Create 3 engaging phonics multiple-choice questions for children aged 4-6 based on this topic: "${context}".
    The questions should be simple, encouraging, and focus on letter sounds, rhymes, or simple vocabulary.
    
    Return pure JSON.
  `;

  try {
    const response = await ai.models.generateContent({
      model: modelId,
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              question: { type: Type.STRING },
              options: { 
                type: Type.ARRAY, 
                items: { type: Type.STRING },
                minItems: 3,
                maxItems: 3
              },
              correctIndex: { type: Type.INTEGER }
            },
            required: ["question", "options", "correctIndex"]
          }
        }
      }
    });

    if (response.text) {
      return JSON.parse(response.text);
    }
    return [];
  } catch (error) {
    console.error("Quiz generation failed", error);
    throw error;
  }
};

export const generateEducationalVideo = async (prompt: string): Promise<string> => {
  const ai = getClient();
  
  // Use Veo for video generation
  const modelId = "veo-3.1-fast-generate-preview";

  try {
    // 1. Start operation
    console.log("Starting video generation...");
    let operation = await ai.models.generateVideos({
      model: modelId,
      prompt: `A cute, bright, educational animation for kids: ${prompt}. High quality, cartoon style.`,
      config: {
        numberOfVideos: 1,
        resolution: '720p',
        aspectRatio: '16:9'
      }
    });

    // 2. Poll for completion
    console.log("Polling video status...");
    while (!operation.done) {
      await new Promise(resolve => setTimeout(resolve, 5000)); // Poll every 5s
      operation = await ai.operations.getVideosOperation({ operation: operation });
      console.log("Still processing...");
    }

    // 3. Extract URI
    const downloadLink = operation.response?.generatedVideos?.[0]?.video?.uri;
    if (!downloadLink) {
      throw new Error("No video URI returned.");
    }

    // 4. Fetch the actual video bytes using the key
    const videoRes = await fetch(`${downloadLink}&key=${process.env.API_KEY}`);
    const blob = await videoRes.blob();
    
    // 5. Create a local object URL for playback
    return URL.createObjectURL(blob);

  } catch (error) {
    console.error("Video generation failed", error);
    throw error;
  }
};