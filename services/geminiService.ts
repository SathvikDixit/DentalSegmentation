import { GoogleGenAI, Modality } from "@google/genai";

export const fileToDataUrl = (file) => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = () => {
      const result = reader.result;
      const mimeType = result.split(';')[0].split(':')[1];
      resolve({ dataUrl: result, mimeType });
    };
    reader.onerror = (error) => reject(error);
  });
};

export const segmentDentalImage = async (imageDataUrl, mimeType) => {
  try {
    if (!process.env.API_KEY) throw new Error("API_KEY environment variable is not set.");

    const base64Data = imageDataUrl.split(",")[1];
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash-image",
      contents: {
        parts: [
          {
            inlineData: {
              data: base64Data,
              mimeType: mimeType,
            },
          },
          {
            text: `
You are a dental segmentation expert model.

### Task:
From the provided dental panoramic X-ray image, generate a precise **binary segmentation mask** that highlights only the **tooth regions**.

### Requirements:
1. Output dimensions must match the input exactly.
2. Mark **tooth regions** as pure white (#FFFFFF).
3. Mark **everything else** (background, jaw, gums, bone) as pure black (#000000).
4. Use clean and sharp edges around teeth; avoid soft blending or grayscale pixels.
5. Ensure individual teeth are clearly separated — preserve boundaries between adjacent teeth.
6. Exclude any dental braces, fillings, or artifacts.

### Internal reasoning (for Gemini):
- Step 1: Detect all visible teeth structures using shape and brightness patterns.
- Step 2: Mask only enamel and dentin areas; ignore root and jawbone.
- Step 3: Normalize pixel values to strict binary (0 or 255).
- Step 4: Output a pure binary mask image.
`,
          },
        ],
      },
      config: {
        temperature: 0.1, // makes output more deterministic
        topP: 0.8,
        responseModalities: [Modality.IMAGE],
      },
    });

    const firstPart = response.candidates?.[0]?.content?.parts?.[0];
    if (firstPart && firstPart.inlineData) {
      const base64MaskData = firstPart.inlineData.data;
      const maskMimeType = firstPart.inlineData.mimeType;
      return `data:${maskMimeType};base64,${base64MaskData}`;
    } else {
      const errorText = response.text || "No image data found in the API response.";
      throw new Error(errorText);
    }
  } catch (error) {
    console.error("Error segmenting dental image:", error);
    throw new Error(`Failed to generate segmentation mask: ${error.message}`);
  }
};
