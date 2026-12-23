import { GoogleGenAI } from '@google/genai';

function getClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error('GEMINI_API_KEY is not configured in the server environment. Add it in Settings > Secrets.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

const DEFAULT_MODEL = 'gemini-helium';

export interface HistoryTurn {
  role: 'user' | 'assistant';
  content: string;
}

export async function generateStudentChatReply(
  userMessage: string,
  history: HistoryTurn[],
  studentContext: { name: string; major: string }
): Promise<string> {
  const ai = getClient();
  const systemInstruction = `You are NEXA AI, a calm, encouraging, and practical student study companion.
The student's name is ${studentContext.name} and their major is ${studentContext.major}.
Give clear, accurate, structured explanations suitable for university/engineering students.
Keep answers concise, readable with short paragraphs, bullet points, or clean code blocks when helpful.
For cybersecurity questions, stay strictly defensive, ethical, and educational — never provide unauthorized exploitation or harmful scanning instructions.`;

  const inputBlocks = [
    ...history.slice(-10).map((turn) => ({
      type: turn.role === 'user' ? ('user_input' as const) : ('model_output' as const),
      content: [{ type: 'text' as const, text: turn.content }],
    })),
    {
      type: 'user_input' as const,
      content: [{ type: 'text' as const, text: userMessage }],
    },
  ];

  const interaction = await ai.interactions.create({
    model: DEFAULT_MODEL,
    input: inputBlocks,
    system_instruction: systemInstruction,
    generation_config: { thinking_level: 'low' },
    store: false,
  });

  const text = interaction.output_text?.trim();
  if (!text) {
    throw new Error('The AI model returned an empty response. Please try again.');
  }
  return text;
}

export interface GeneratedStudySlot {
  subject: string;
  topic: string;
  day_of_week: string;
  time_slot: string;
  duration_minutes: number;
}

export async function generateAiStudyPlan(
  subjects: string,
  hoursPerDay: number,
  goal: string
): Promise<GeneratedStudySlot[]> {
  const ai = getClient();
  const prompt = `Create a balanced weekly study plan (5 to 7 focused sessions across Monday to Sunday) for a student studying: ${subjects}.
Daily budget: ${hoursPerDay} hours/day.
Goal: ${goal}.
Return only valid JSON matching the requested schema.`;

  const interaction = await ai.interactions.create({
    model: DEFAULT_MODEL,
    input: prompt,
    system_instruction: 'You are an expert academic advisor designing realistic, focused weekly study timetables.',
    generation_config: { thinking_level: 'low' },
    store: false,
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            subject: { type: 'string' },
            topic: { type: 'string' },
            day_of_week: {
              type: 'string',
              enum: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'],
            },
            time_slot: { type: 'string', description: '24-hour HH:MM format like 09:00 or 14:30' },
            duration_minutes: { type: 'integer' },
          },
          required: ['subject', 'topic', 'day_of_week', 'time_slot', 'duration_minutes'],
        },
      },
    },
  });

  const raw = interaction.output_text?.trim();
  if (!raw) {
    throw new Error('Unable to generate study plan right now.');
  }
  const parsed = JSON.parse(raw) as unknown;
  if (!Array.isArray(parsed)) {
    throw new Error('Unexpected study plan format received.');
  }
  return parsed.slice(0, 10).map((slot) => ({
    subject: String(slot.subject ?? 'General Study').slice(0, 80),
    topic: String(slot.topic ?? 'Core Review').slice(0, 140),
    day_of_week: String(slot.day_of_week ?? 'Monday'),
    time_slot: String(slot.time_slot ?? '09:00').slice(0, 5),
    duration_minutes: Math.max(20, Math.min(180, Number(slot.duration_minutes) || 60)),
  }));
}

export async function generateConceptExplanation(question: string, correctAnswer: string, topic: string): Promise<string> {
  const ai = getClient();
  const interaction = await ai.interactions.create({
    model: DEFAULT_MODEL,
    input: `Topic: ${topic}\nQuestion: ${question}\nCorrect answer: ${correctAnswer}\nGive a crisp 3-4 sentence explanation of why this answer is right and one memorable takeaway for an exam.`,
    system_instruction: 'You are a concise university tutor explaining quiz answers clearly.',
    generation_config: { thinking_level: 'minimal' },
    store: false,
  });
  return interaction.output_text?.trim() || 'No explanation generated.';
}

export async function generateResumeFeedback(resumeText: string, targetRole: string): Promise<string> {
  const ai = getClient();
  const interaction = await ai.interactions.create({
    model: DEFAULT_MODEL,
    input: `Target Role: ${targetRole}\n\nStudent Resume / Summary:\n${resumeText}\n\nProvide:\n1. Strengths (2 bullets)\n2. Specific Improvements (3 bullets focusing on impact metrics and keywords)\n3. One rewritten high-impact bullet point example.`,
    system_instruction: 'You are a practical campus recruiter and engineering career coach. Be direct, supportive, and concrete.',
    generation_config: { thinking_level: 'low' },
    store: false,
  });
  const text = interaction.output_text?.trim();
  if (!text) {
    throw new Error('Unable to generate resume feedback right now.');
  }
  return text;
}
