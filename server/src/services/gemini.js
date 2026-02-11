import { GoogleGenerativeAI } from '@google/generative-ai';

// Initialize Gemini - recreate on each call to pick up env changes
const getModel = () => {
  const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY || '');
  return genAI.getGenerativeModel({ model: 'gemini-1.5-flash' });
};

// System prompt for the AI assistant
const SYSTEM_PROMPT = `You are UniStand AI, a helpful assistant for software development teams. Be concise and helpful.`;

/**
 * Chat with Gemini AI
 */
export async function chatWithGemini(message, context = []) {
  try {
    if (!process.env.GEMINI_API_KEY) {
      return 'AI not configured. Add GEMINI_API_KEY to server/.env file.';
    }

    const model = getModel();

    // Build context string from previous messages
    let contextStr = '';
    if (context.length > 0) {
      contextStr = 'Previous conversation:\n' +
        context.slice(-6).map(m => `${m.role}: ${m.content}`).join('\n') + '\n\n';
    }

    const prompt = `${SYSTEM_PROMPT}\n\n${contextStr}User: ${message}\n\nAssistant:`;

    const result = await model.generateContent(prompt);
    const response = result.response;
    return response.text();
  } catch (error) {
    console.error('Gemini API error:', error.message);

    if (error.message?.includes('API_KEY') || error.message?.includes('API key')) {
      return 'Invalid API key. Get a free key from https://aistudio.google.com/apikey';
    }

    if (error.message?.includes('quota') || error.message?.includes('rate')) {
      return 'API rate limit reached. Please wait a moment and try again.';
    }

    return `AI Error: ${error.message || 'Unknown error'}. Check server console for details.`;
  }
}

/**
 * Generate a summary of standup responses
 */
export async function generateStandupSummary(standup) {
  try {
    if (!process.env.GEMINI_API_KEY) {
      return 'AI summary unavailable - no API key configured.';
    }

    const model = getModel();

    const responsesText = standup.responses
      .map((r) => `${r.user.name}: Yesterday: ${r.yesterday}, Today: ${r.today}, Blockers: ${r.blockers || 'None'}`)
      .join('\n');

    const prompt = `Summarize these standup updates briefly:\n\n${responsesText}`;

    const result = await model.generateContent(prompt);
    return result.response.text();
  } catch (error) {
    console.error('Standup summary error:', error.message);
    return 'Unable to generate summary: ' + error.message;
  }
}

/**
 * Generate action items from meeting notes
 */
export async function extractActionItems(meetingNotes) {
  try {
    if (!process.env.GEMINI_API_KEY) {
      return [];
    }

    const model = getModel();

    const prompt = `Extract action items from these notes as JSON array:
${meetingNotes}

Return only: [{"task": "...", "assignee": "...", "priority": "HIGH/MEDIUM/LOW"}]`;

    const result = await model.generateContent(prompt);
    const text = result.response.text();

    const jsonMatch = text.match(/\[[\s\S]*\]/);
    return jsonMatch ? JSON.parse(jsonMatch[0]) : [];
  } catch (error) {
    console.error('Extract action items error:', error.message);
    return [];
  }
}

export default {
  chatWithGemini,
  generateStandupSummary,
  extractActionItems,
};
