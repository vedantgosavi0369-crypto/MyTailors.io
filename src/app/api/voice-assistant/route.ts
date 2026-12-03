import { NextRequest, NextResponse } from 'next/server';
import { GoogleGenAI, Type } from '@google/genai';
import { GarmentProduct, MatchResult, Unit, UserProfile, FitPreference } from '@/types';

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
};

export async function OPTIONS() {
  return new NextResponse(null, {
    status: 204,
    headers: CORS_HEADERS,
  });
}

interface VoiceAssistantRequest {
  message: string;
  profile: UserProfile;
  currentProduct?: GarmentProduct | null;
  currentResult?: MatchResult | null;
  unit?: Unit;
  history?: Array<{ sender: 'ai' | 'user'; text: string }>;
}

const VOICE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    spokenText: {
      type: Type.STRING,
      description:
        'A warm, concise, conversational spoken response. 1 to 3 short sentences, under 40 words. Strictly plain text with no markdown, asterisks, bullet points, or special characters, ready for text-to-speech audio.',
    },
    actionType: {
      type: Type.STRING,
      enum: ['none', 'update_measurements', 'set_fit_preference', 'start_guided_measuring'],
      description: 'The user action triggered by the message, or none.',
    },
    measurements: {
      type: Type.OBJECT,
      properties: {
        chest: { type: Type.NUMBER, description: 'Measurement in cm' },
        waist: { type: Type.NUMBER, description: 'Measurement in cm' },
        hip: { type: Type.NUMBER, description: 'Measurement in cm' },
        shoulder: { type: Type.NUMBER, description: 'Measurement in cm' },
        sleeve: { type: Type.NUMBER, description: 'Measurement in cm' },
        inseam: { type: Type.NUMBER, description: 'Measurement in cm' },
        height: { type: Type.NUMBER, description: 'Measurement in cm' },
      },
      description: 'Body measurements to update in cm.',
    },
    fitPreference: {
      type: Type.STRING,
      enum: ['slim', 'regular', 'loose'],
      description: 'Fit preference change if requested.',
    },
    actionDescription: {
      type: Type.STRING,
      description: 'Short label of what was updated, e.g. "Updated Chest to 102 cm".',
    },
  },
  required: ['spokenText', 'actionType'],
};

// Intelligent tailoring heuristic fallback if Gemini API is unavailable or offline
function generateSmartFallback(
  message: string,
  profile: UserProfile,
  currentProduct?: GarmentProduct | null,
  currentResult?: MatchResult | null,
  unit: Unit = 'cm'
): {
  spokenText: string;
  actionType: 'none' | 'update_measurements' | 'set_fit_preference' | 'start_guided_measuring';
  measurements?: Record<string, number>;
  fitPreference?: FitPreference;
  actionDescription?: string;
} {
  const lower = message.toLowerCase();

  // 1. Guided measuring trigger
  if (
    lower.includes('start guided') ||
    lower.includes('measure me') ||
    lower.includes('guide me') ||
    lower.includes('start measuring')
  ) {
    return {
      spokenText: `Let's get your exact dimensions, ${profile.name}. First, what is your chest measurement?`,
      actionType: 'start_guided_measuring',
      actionDescription: 'Initiated guided measurement flow',
    };
  }

  // 2. Fit preference commands
  if (lower.includes('slim') || lower.includes('tighter') || lower.includes('snug')) {
    return {
      spokenText: "I've tuned your profile to slim fit. The engine will now target tighter garment ease.",
      actionType: 'set_fit_preference',
      fitPreference: 'slim',
      actionDescription: 'Switched to Slim Fit',
    };
  }
  if (lower.includes('loose') || lower.includes('relaxed') || lower.includes('oversized') || lower.includes('baggy')) {
    return {
      spokenText: "Switched to relaxed fit. You will now get generous ease for a drape-forward silhouette.",
      actionType: 'set_fit_preference',
      fitPreference: 'loose',
      actionDescription: 'Switched to Relaxed Fit',
    };
  }
  if (lower.includes('regular') || lower.includes('standard') || lower.includes('classic')) {
    return {
      spokenText: "Set to classic regular fit for standard daily comfort and proportion.",
      actionType: 'set_fit_preference',
      fitPreference: 'regular',
      actionDescription: 'Switched to Regular Fit',
    };
  }

  // 3. Measurement updates
  const chestMatch = lower.match(/(?:chest|bust).*?(\d+(?:\.\d+)?)/);
  const waistMatch = lower.match(/waist.*?(\d+(?:\.\d+)?)/);
  const hipMatch = lower.match(/(?:hip|hips).*?(\d+(?:\.\d+)?)/);
  const shoulderMatch = lower.match(/(?:shoulder|shoulders).*?(\d+(?:\.\d+)?)/);
  const inseamMatch = lower.match(/inseam.*?(\d+(?:\.\d+)?)/);

  if (chestMatch || waistMatch || hipMatch || shoulderMatch || inseamMatch) {
    const measurements: Record<string, number> = {};
    const updates: string[] = [];

    if (chestMatch) {
      const val = parseFloat(chestMatch[1]);
      measurements.chest = val;
      updates.push(`chest ${val}${unit}`);
    }
    if (waistMatch) {
      const val = parseFloat(waistMatch[1]);
      measurements.waist = val;
      updates.push(`waist ${val}${unit}`);
    }
    if (hipMatch) {
      const val = parseFloat(hipMatch[1]);
      measurements.hip = val;
      updates.push(`hips ${val}${unit}`);
    }
    if (shoulderMatch) {
      const val = parseFloat(shoulderMatch[1]);
      measurements.shoulder = val;
      updates.push(`shoulders ${val}${unit}`);
    }
    if (inseamMatch) {
      const val = parseFloat(inseamMatch[1]);
      measurements.inseam = val;
      updates.push(`inseam ${val}${unit}`);
    }

    return {
      spokenText: `Noted! I've updated your ${updates.join(' and ')} and recalculated your size recommendations.`,
      actionType: 'update_measurements',
      measurements,
      actionDescription: `Updated ${updates.join(', ')}`,
    };
  }

  // 4. Garment specific questions
  if (currentProduct && currentResult) {
    if (lower.includes('why') || lower.includes('recommend') || lower.includes('size')) {
      return {
        spokenText: `For the ${currentProduct.brand} ${currentProduct.title}, size ${currentResult.recommendedSize} is ideal with ${currentResult.fitScore}% match confidence because it provides the right ease over your ${profile.measurements.chest} centimeter chest.`,
        actionType: 'none',
      };
    }

    if (lower.includes('shrink') || lower.includes('wash') || lower.includes('care')) {
      return {
        spokenText: `For premium pieces like this ${currentProduct.title}, we recommend cold delicate wash and hang dry to maintain zero fabric shrinkage and preserve the garment geometry.`,
        actionType: 'none',
      };
    }

    if (lower.includes('shoulder') || lower.includes('broad')) {
      const shoulderDim = currentProduct.availableSizes.find(
        (s) => s.sizeLabel === currentResult.recommendedSize
      )?.measurements.shoulder;
      const shoulderText = shoulderDim ? `at ${shoulderDim} centimeters` : 'cut with natural drape';
      return {
        spokenText: `Your shoulder width is ${profile.measurements.shoulder} centimeters. Size ${currentResult.recommendedSize} features shoulder seams ${shoulderText}, allowing effortless arm mobility.`,
        actionType: 'none',
      };
    }

    if (lower.includes('chest') || lower.includes('tight')) {
      return {
        spokenText: `With your chest at ${profile.measurements.chest} centimeters, size ${currentResult.recommendedSize} gives tailored comfort without tightness across the chest plate.`,
        actionType: 'none',
      };
    }

    if (lower.includes('waist') || lower.includes('belly')) {
      return {
        spokenText: `Your waist is recorded at ${profile.measurements.waist} centimeters. Size ${currentResult.recommendedSize} provides comfortable ease without excess bunching.`,
        actionType: 'none',
      };
    }

    if (lower.includes('style') || lower.includes('wear') || lower.includes('match') || lower.includes('look')) {
      return {
        spokenText: `The ${currentProduct.title} pairs magnificently with tailored wool trousers or raw denim. Stick to neutral palettes like charcoal, ecru, or midnight black for timeless elegance.`,
        actionType: 'none',
      };
    }
  }

  // 5. How to measure guidance
  if (lower.includes('how to measure') || lower.includes('how do i measure')) {
    if (lower.includes('chest')) {
      return {
        spokenText: "Wrap the tape horizontally around the fullest part of your chest under your armpits. Keep the tape level and breathe naturally.",
        actionType: 'none',
      };
    }
    if (lower.includes('waist')) {
      return {
        spokenText: "Place the tape around your natural waistline, just above your navel, without holding your breath.",
        actionType: 'none',
      };
    }
    if (lower.includes('inseam')) {
      return {
        spokenText: "Measure from your crotch seam along the inside leg straight down to your ankle bone.",
        actionType: 'none',
      };
    }
  }

  // 6. General sartorial assistance
  return {
    spokenText: `I am here to ensure you get an immaculate fit, ${profile.name}. You can ask about garment ease, shoulder fit, fabric care, or tell me to adjust your dimensions.`,
    actionType: 'none',
  };
}

export async function POST(req: NextRequest) {
  try {
    let body: Record<string, unknown> | undefined;
    try {
      body = (await req.json()) as Record<string, unknown>;
    } catch {
      return NextResponse.json(
        { success: false, error: 'Invalid JSON body' },
        { status: 400, headers: CORS_HEADERS }
      );
    }

    const { message, profile, currentProduct, currentResult, unit = 'cm', history = [] } =
      (body || {}) as unknown as VoiceAssistantRequest;

    if (!message || typeof message !== 'string' || !message.trim()) {
      return NextResponse.json(
        { success: false, error: 'Message text is required' },
        { status: 400, headers: CORS_HEADERS }
      );
    }

    const cleanMessage = message.trim();
    const apiKey = (process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY)?.trim();

    if (!apiKey) {
      const fallback = generateSmartFallback(cleanMessage, profile, currentProduct, currentResult, unit);
      return NextResponse.json({ success: true, ...fallback, source: 'heuristic' }, { status: 200, headers: CORS_HEADERS });
    }

    // Prepare context for Gemini AI
    const profileSummary = `
Customer Name: ${profile?.name || 'Guest'}
Gender: ${profile?.gender || 'unisex'}
Fit Preference: ${profile?.defaultFitPreference || 'regular'}
Preferred Unit: ${unit}
User Body Measurements (in cm):
- Chest: ${profile?.measurements?.chest || 98} cm
- Waist: ${profile?.measurements?.waist || 82} cm
- Hip: ${profile?.measurements?.hip || 98} cm
- Shoulder: ${profile?.measurements?.shoulder || 46} cm
- Inseam: ${profile?.measurements?.inseam || 80} cm
- Height: ${profile?.measurements?.height || 178} cm
    `.trim();

    const productSummary = currentProduct
      ? `
Active Garment:
- Title: ${currentProduct.title}
- Brand: ${currentProduct.brand}
- Category: ${currentProduct.garmentType}
- Available Sizes: ${currentProduct.availableSizes.map((s) => s.sizeLabel).join(', ')}
${
  currentResult
    ? `- Recommended Size: ${currentResult.recommendedSize} (${currentResult.fitScore}% match)
- Confidence: ${currentResult.confidence}
- Tailor Explanation: ${currentResult.explanation}`
    : ''
}
      `.trim()
      : 'No product currently selected.';

    const recentHistory = history
      .slice(-4)
      .map((h) => `${h.sender === 'user' ? 'Customer' : 'Assistant'}: ${h.text}`)
      .join('\n');

    const prompt = `
You are the master bespoke tailor, personal stylist, and sizing consultant for VÉLORÉ / trialRoom.ai.
Your spoken voice answers are delivered through speech synthesis to the customer in real-time.

CONTEXT:
${profileSummary}

${productSummary}

RECENT CHAT HISTORY:
${recentHistory || 'No previous history.'}

CUSTOMER SPOKEN MESSAGE:
"${cleanMessage}"

INSTRUCTIONS:
1. Speak warmly, authoritatively, and concisely. Keep answers strictly to 1 to 3 short spoken sentences (maximum 40 words total).
2. DO NOT use markdown, bullet points, asterisks, citations, or quotes. Deliver pure spoken English suitable for Web Speech Text-to-Speech.
3. If the user asks about fit, shoulders, chest, waist, sizing up/down, or why a size was picked, refer to their exact measurements and the garment ease with bespoke tailoring precision.
4. If the user mentions updating a measurement (e.g., "my chest is 102", "make my waist 32 inches"), set actionType to "update_measurements", provide the converted value in cm in measurements object, and confirm it spoken aloud.
5. If the user asks for slim, tight, loose, oversized, or regular fit, set actionType to "set_fit_preference" and set fitPreference accordingly.
6. If the user asks to start measuring or guide them, set actionType to "start_guided_measuring".
7. For all other styling, care, fabric, or general fashion questions, answer as a world-class luxury tailor.
    `.trim();

    const ai = new GoogleGenAI({ apiKey });
    const configuredModel = process.env.GEMINI_MODEL || 'gemini-3.1-flash-lite';
    const modelsToTry = Array.from(new Set([configuredModel, 'gemini-3.1-flash-lite', 'gemini-3.5-flash', 'gemini-3.8-flash']));

    let rawText: string | undefined;

    for (const modelName of modelsToTry) {
      try {
        const response = await ai.models.generateContent({
          model: modelName,
          contents: prompt,
          config: {
            systemInstruction:
              'You are a high-end bespoke master tailor and voice sizing assistant. Return structured JSON with concise spoken text and actionable parameters.',
            responseMimeType: 'application/json',
            responseSchema: VOICE_SCHEMA,
            temperature: 0.3,
          },
        });

        if (response?.text) {
          rawText = response.text;
          break;
        }
      } catch (err: unknown) {
        console.warn(`[VoiceAssistant] Model ${modelName} failed, falling back to next`, err instanceof Error ? err.message : err);
      }
    }

    if (rawText) {
      try {
        let cleaned = rawText.trim();
        if (cleaned.startsWith('```')) {
          cleaned = cleaned.replace(/^```(?:json)?\s*\n?/, '').replace(/\n?```\s*$/, '').trim();
        }
        const parsed = JSON.parse(cleaned);
        if (parsed?.spokenText) {
          return NextResponse.json(
            {
              success: true,
              spokenText: parsed.spokenText,
              actionType: parsed.actionType || 'none',
              measurements: parsed.measurements,
              fitPreference: parsed.fitPreference,
              actionDescription: parsed.actionDescription,
              source: 'gemini',
            },
            { status: 200, headers: CORS_HEADERS }
          );
        }
      } catch (parseErr) {
        console.warn('[VoiceAssistant] JSON parse error on Gemini output:', parseErr);
      }
    }

    // Heuristic fallback if Gemini fails or returns invalid format
    const fallback = generateSmartFallback(cleanMessage, profile, currentProduct, currentResult, unit);
    return NextResponse.json({ success: true, ...fallback, source: 'smart_fallback' }, { status: 200, headers: CORS_HEADERS });
  } catch (err: unknown) {
    const errorMsg = err instanceof Error ? err.message : 'Voice assistant processing error';
    console.error('Error in /api/voice-assistant:', err);
    return NextResponse.json({ success: false, error: errorMsg }, { status: 500, headers: CORS_HEADERS });
  }
}
