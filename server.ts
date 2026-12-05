import express from 'express';
import path from 'path';
import dotenv from 'dotenv';
import { GoogleGenAI, Type } from '@google/genai';
import { createServer as createViteServer } from 'vite';

dotenv.config();

const app = express();
const PORT = Number(process.env.PORT || 3000);

app.use(express.json({ limit: '50mb' }));

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured in environment secrets.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', service: 'aethercut-studio' });
});

app.post('/api/ai/generate-video-plan', async (req, res) => {
  try {
    const {
      prompt,
      style = 'Cinematic Editorial',
      mood = 'Dynamic & Atmospheric',
      aspectRatio = '16:9',
      targetDuration = 24,
      mediaItems = [],
      beatTimestamps = [],
      songSections = [],
    } = req.body ?? {};

    if (!prompt || typeof prompt !== 'string' || !prompt.trim()) {
      res.status(400).json({ error: 'Prompt video tidak boleh kosong.' });
      return;
    }

    const ai = getGeminiClient();

    const mediaSummary = Array.isArray(mediaItems) && mediaItems.length > 0
      ? mediaItems
          .map((m: { id: string; name: string; category: string; description?: string }) =>
            `- ID: "${m.id}", Name: "${m.name}", Type: ${m.category}${m.description ? `, Desc: ${m.description}` : ''}`
          )
          .join('\n')
      : 'No external media uploaded; design procedural generative scenes.';

    const beatsInfo = Array.isArray(beatTimestamps) && beatTimestamps.length > 0
      ? `Detected ${beatTimestamps.length} musical beats starting at ${beatTimestamps.slice(0, 12).map((b: number) => b.toFixed(2)).join(', ')}s.`
      : 'No music beat track provided; pace cuts rhythmically around 3-5 seconds per scene.';

    const sectionsInfo = Array.isArray(songSections) && songSections.length > 0
      ? `Song structure: ${songSections.map((s: { label: string; startTime: number; endTime: number }) => `${s.label} (${s.startTime.toFixed(1)}s-${s.endTime.toFixed(1)}s)`).join(', ')}.`
      : '';

    const systemInstruction = `You are a senior film director, motion graphics designer, and video editor inside AetherCut Studio.
Given a user prompt, visual style, mood, aspect ratio, available project media, and musical beat/section data, generate a cohesive multi-scene cinematic video storyboard plan.
Use the available media IDs when relevant, or leave suggestedAssetId empty to generate procedural animated scenes.
Choose cameraMovement strictly from: "static", "zoom-in", "zoom-out", "pan-left", "pan-right", "ken-burns", "dolly-3d", "beat-pulse".
Choose transitionIn strictly from: "none", "cross-dissolve", "liquid-glass", "whip-pan", "zoom-morph", "cinematic-fade".
Choose motionEffect strictly from: "2d-motion", "3d-motion", "kinetic-typography", "animated-infographics", "ui-animation", "liquid-glass", "glassmorphism", "isometric", "camera-zoom", "animated-ui-cards", "text-mask", "growing-chart", "shape-morphing", "particle-animation", "logo-animation", "3d-typography", "smooth-transition", "parallax", "cinematic-animation", "dynamic-text".
Keep scene durations summing close to ${targetDuration} seconds (4 to 8 scenes).`;

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: `Prompt: ${prompt}
Style: ${style}
Mood: ${mood}
Aspect Ratio: ${aspectRatio}
Target Duration: ${targetDuration}s
Available Media:
${mediaSummary}
Audio Context: ${beatsInfo} ${sectionsInfo}`,
      config: {
        systemInstruction,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            projectTitle: { type: Type.STRING },
            directorNotes: { type: Type.STRING },
            scenes: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  title: { type: Type.STRING },
                  visualConcept: { type: Type.STRING },
                  duration: { type: Type.NUMBER },
                  cameraMovement: { type: Type.STRING },
                  transitionIn: { type: Type.STRING },
                  motionEffect: { type: Type.STRING },
                  overlayText: { type: Type.STRING },
                  primaryColor: { type: Type.STRING },
                  secondaryColor: { type: Type.STRING },
                  suggestedAssetId: { type: Type.STRING },
                },
                required: [
                  'title',
                  'visualConcept',
                  'duration',
                  'cameraMovement',
                  'transitionIn',
                  'motionEffect',
                  'overlayText',
                  'primaryColor',
                  'secondaryColor',
                ],
              },
            },
          },
          required: ['projectTitle', 'directorNotes', 'scenes'],
        },
      },
    });

    const rawText = (response.text ?? '').trim();
    if (!rawText) {
      res.status(502).json({ error: 'Model returned an empty storyboard response.' });
      return;
    }

    const parsed = JSON.parse(rawText);
    res.json(parsed);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to generate AI video plan.';
    console.error('[api/ai/generate-video-plan]', message);
    res.status(500).json({ error: message });
  }
});

app.post('/api/ai/motion-graphics', async (req, res) => {
  try {
    const {
      prompt,
      revisionInstruction,
      previousSpec,
      beatBpm = 120,
      aspectRatio = '16:9',
    } = req.body ?? {};

    if (!prompt || typeof prompt !== 'string' || !prompt.trim()) {
      res.status(400).json({ error: 'Prompt motion graphics tidak boleh kosong.' });
      return;
    }

    const ai = getGeminiClient();

    const systemInstruction = `You are a lead After Effects & Cinema 4D Motion Graphics Director.
Translate the user's motion graphics prompt (and optional revision request) into structured motion graphic layer specifications that our canvas compositor can render immediately.
Supported effect types (pick 1 to 3 complementary effects):
"2d-motion", "3d-motion", "kinetic-typography", "animated-infographics", "ui-animation", "liquid-glass", "glassmorphism", "isometric", "camera-zoom", "animated-ui-cards", "text-mask", "growing-chart", "shape-morphing", "particle-animation", "logo-animation", "3d-typography", "smooth-transition", "parallax", "cinematic-animation", "dynamic-text".
Return crisp hex colors, realistic intensity (25-95), speed (0.5-2.2), optional infographic chartValues (array of 4-6 numbers 10..100), cardTitle/cardMetric, and kinetic headline text.`;

    const userMessage = revisionInstruction && previousSpec
      ? `Original prompt: ${prompt}
Previous specification: ${JSON.stringify(previousSpec)}
Revision instruction: ${revisionInstruction}
BPM: ${beatBpm}, Aspect Ratio: ${aspectRatio}`
      : `Motion graphics prompt: ${prompt}
BPM: ${beatBpm}, Aspect Ratio: ${aspectRatio}`;

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: userMessage,
      config: {
        systemInstruction,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            conceptName: { type: Type.STRING },
            summary: { type: Type.STRING },
            cameraMovement: { type: Type.STRING },
            headlineText: { type: Type.STRING },
            textAnimationStyle: { type: Type.STRING },
            effects: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  type: { type: Type.STRING },
                  label: { type: Type.STRING },
                  intensity: { type: Type.NUMBER },
                  speed: { type: Type.NUMBER },
                  accentColor: { type: Type.STRING },
                  secondaryColor: { type: Type.STRING },
                  beatReactive: { type: Type.BOOLEAN },
                  cardTitle: { type: Type.STRING },
                  cardMetric: { type: Type.STRING },
                  chartValues: {
                    type: Type.ARRAY,
                    items: { type: Type.NUMBER },
                  },
                },
                required: ['type', 'label', 'intensity', 'speed', 'accentColor', 'beatReactive'],
              },
            },
          },
          required: ['conceptName', 'summary', 'cameraMovement', 'headlineText', 'effects'],
        },
      },
    });

    const rawText = (response.text ?? '').trim();
    if (!rawText) {
      res.status(502).json({ error: 'Model returned empty motion graphics specification.' });
      return;
    }

    const parsed = JSON.parse(rawText);
    res.json(parsed);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to generate motion graphics spec.';
    console.error('[api/ai/motion-graphics]', message);
    res.status(500).json({ error: message });
  }
});

app.post('/api/ai/transcribe-lyrics', async (req, res) => {
  try {
    const { audioBase64, mimeType = 'audio/mpeg', duration = 30, trackName = 'Audio Track' } = req.body ?? {};

    if (!audioBase64 || typeof audioBase64 !== 'string') {
      res.status(400).json({ error: 'Audio payload is required for lyrics transcription.' });
      return;
    }

    const ai = getGeminiClient();

    // 1. Transcribe spoken/sung audio using gemini-3.5-transcribe
    const transcriptionResp = await ai.models.generateContent({
      model: 'gemini-3.5-transcribe',
      contents: {
        parts: [
          {
            inlineData: {
              mimeType,
              data: audioBase64,
            },
          },
          {
            text: 'Transcribe all vocals, lyrics, or spoken words in this audio with timing cues if heard. If instrumental only, state "INSTRUMENTAL".',
          },
        ],
      },
    });

    const transcript = (transcriptionResp.text ?? '').trim();

    // 2. Align transcript into structured lyric lines & song sections via gemini-4-hydrogen
    const alignmentResp = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: `Track name: "${trackName}"
Total duration: ${duration.toFixed(1)} seconds
Raw transcription:
${transcript || 'INSTRUMENTAL'}

Create synchronized lyric captions (or rhythmic instrumental title cues if instrumental) spanning 0s to ${duration.toFixed(1)}s, ensuring startTime < endTime <= ${duration.toFixed(1)}.`,
      config: {
        systemInstruction: 'Align the transcribed lyrics into clean, short subtitle/kinetic lyric segments with startTime, endTime, text, and song section ("Intro", "Verse", "Chorus", "Bridge", "Outro").',
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            isInstrumental: { type: Type.BOOLEAN },
            lyrics: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  startTime: { type: Type.NUMBER },
                  endTime: { type: Type.NUMBER },
                  text: { type: Type.STRING },
                  section: { type: Type.STRING },
                },
                required: ['startTime', 'endTime', 'text', 'section'],
              },
            },
          },
          required: ['isInstrumental', 'lyrics'],
        },
      },
    });

    const alignedText = (alignmentResp.text ?? '').trim();
    const parsed = alignedText ? JSON.parse(alignedText) : { isInstrumental: true, lyrics: [] };
    res.json({ transcript, ...parsed });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to transcribe and synchronize audio lyrics.';
    console.error('[api/ai/transcribe-lyrics]', message);
    res.status(500).json({ error: message });
  }
});

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('/{*path}', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`AetherCut Studio server running at http://0.0.0.0:${PORT}`);
  });
}

startServer();
