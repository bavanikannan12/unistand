import { Router } from 'express';
import prisma from '../config/database.js';
import { authenticateToken } from '../middleware/auth.js';
import { chatWithGemini, generateStandupSummary } from '../services/gemini.js';

const router = Router();

router.use(authenticateToken);

// Seed mock conversations for a user if they have none
async function seedMockConversations(userId) {
  const existingCount = await prisma.aIConversation.count({ where: { userId } });
  if (existingCount > 0) return;

  console.log('Seeding mock AI conversations...');

  const conv1 = await prisma.aIConversation.create({
    data: { title: 'Sprint Planning Help', userId },
  });

  await prisma.aIMessage.createMany({
    data: [
      { conversationId: conv1.id, role: 'user', content: 'Can you help me plan our next sprint?' },
      { conversationId: conv1.id, role: 'assistant', content: 'Of course! Here are some tips for effective sprint planning:\n\n1. **Review the backlog** - Prioritize items based on business value\n2. **Set clear goals** - Define what success looks like for this sprint\n3. **Estimate tasks** - Use story points or time estimates\n4. **Don\'t overcommit** - Leave buffer for unexpected issues\n5. **Break down large tasks** - Aim for tasks completable in 1-2 days\n\nWould you like me to help you break down specific features or estimate tasks?' },
      { conversationId: conv1.id, role: 'user', content: 'What\'s a good sprint velocity for a team of 4?' },
      { conversationId: conv1.id, role: 'assistant', content: 'Sprint velocity varies by team, but here are some guidelines for a 4-person team:\n\n**Starting point:**\n- New teams: 20-30 story points per 2-week sprint\n- Established teams: 30-50 story points\n\n**Factors that affect velocity:**\n- Team experience and skill levels\n- Technical debt in the codebase\n- Meeting overhead\n- Holidays/PTO\n\n**Tips:**\n- Track velocity over 3-4 sprints before setting targets\n- Focus on consistency over high numbers\n- Adjust based on actual completion rates\n\nWould you like help setting up sprint tracking in your project?' },
    ],
  });

  const conv2 = await prisma.aIConversation.create({
    data: { title: 'Code Review Best Practices', userId },
  });

  await prisma.aIMessage.createMany({
    data: [
      { conversationId: conv2.id, role: 'user', content: 'What are the best practices for code reviews?' },
      { conversationId: conv2.id, role: 'assistant', content: 'Here are key code review best practices:\n\n**For Reviewers:**\n- Review within 24 hours\n- Focus on logic, not style (use linters for that)\n- Ask questions instead of making demands\n- Praise good code, not just criticize\n- Keep reviews under 400 lines when possible\n\n**For Authors:**\n- Write clear PR descriptions\n- Self-review before requesting\n- Keep PRs small and focused\n- Respond to feedback constructively\n\n**What to look for:**\n- Security vulnerabilities\n- Edge cases and error handling\n- Test coverage\n- Code readability\n- Performance implications\n\nWant me to create a code review checklist for your team?' },
    ],
  });

  const conv3 = await prisma.aIConversation.create({
    data: { title: 'Daily Standup Tips', userId },
  });

  await prisma.aIMessage.createMany({
    data: [
      { conversationId: conv3.id, role: 'user', content: 'How can we make our daily standups more effective?' },
      { conversationId: conv3.id, role: 'assistant', content: 'Here are tips for effective daily standups:\n\n**Keep it short:**\n- 15 minutes max\n- Each person speaks for 1-2 minutes\n- Stand up (if in person) to keep it brief\n\n**Structure:**\n1. What did I complete yesterday?\n2. What will I work on today?\n3. Any blockers?\n\n**Best practices:**\n- Same time every day\n- Start on time, even if people are missing\n- Take detailed discussions offline\n- Focus on commitments, not status reports\n- Use a timer if needed\n\n**Remote teams:**\n- Use video when possible\n- Consider async standups for timezone differences\n- Use tools like UniStand to track updates!\n\nThe Standup feature in UniStand can help you track these updates. Would you like tips on using it?' },
    ],
  });

  console.log('Mock AI conversations created!');
}

// Get user's AI conversations
router.get('/conversations', async (req, res) => {
  try {
    // Seed mock conversations if user has none
    await seedMockConversations(req.user.id);

    const conversations = await prisma.aIConversation.findMany({
      where: { userId: req.user.id },
      include: {
        _count: {
          select: { messages: true },
        },
      },
      orderBy: { updatedAt: 'desc' },
    });

    res.json({ conversations });
  } catch (error) {
    console.error('Get conversations error:', error);
    res.status(500).json({ error: { message: 'Failed to get conversations' } });
  }
});

// Get single conversation with messages
router.get('/conversations/:id', async (req, res) => {
  try {
    const conversation = await prisma.aIConversation.findUnique({
      where: { id: req.params.id },
      include: {
        messages: {
          orderBy: { createdAt: 'asc' },
        },
      },
    });

    if (!conversation) {
      return res.status(404).json({ error: { message: 'Conversation not found' } });
    }

    if (conversation.userId !== req.user.id) {
      return res.status(403).json({ error: { message: 'Access denied' } });
    }

    res.json({ conversation });
  } catch (error) {
    console.error('Get conversation error:', error);
    res.status(500).json({ error: { message: 'Failed to get conversation' } });
  }
});

// Create new conversation
router.post('/conversations', async (req, res) => {
  try {
    const { title } = req.body;

    const conversation = await prisma.aIConversation.create({
      data: {
        title: title || 'New Conversation',
        userId: req.user.id,
      },
    });

    res.status(201).json({ conversation });
  } catch (error) {
    console.error('Create conversation error:', error);
    res.status(500).json({ error: { message: 'Failed to create conversation' } });
  }
});

// Delete conversation
router.delete('/conversations/:id', async (req, res) => {
  try {
    const conversation = await prisma.aIConversation.findUnique({
      where: { id: req.params.id },
    });

    if (!conversation || conversation.userId !== req.user.id) {
      return res.status(403).json({ error: { message: 'Access denied' } });
    }

    await prisma.aIConversation.delete({
      where: { id: req.params.id },
    });

    res.json({ message: 'Conversation deleted' });
  } catch (error) {
    console.error('Delete conversation error:', error);
    res.status(500).json({ error: { message: 'Failed to delete conversation' } });
  }
});

// Send message and get AI response
router.post('/chat', async (req, res) => {
  try {
    const { message, conversationId, isVoice } = req.body;

    if (!message) {
      return res.status(400).json({ error: { message: 'Message is required' } });
    }

    let conversation;

    // Get or create conversation
    if (conversationId) {
      conversation = await prisma.aIConversation.findUnique({
        where: { id: conversationId },
        include: {
          messages: {
            orderBy: { createdAt: 'asc' },
            take: 20, // Context window
          },
        },
      });

      if (!conversation || conversation.userId !== req.user.id) {
        return res.status(403).json({ error: { message: 'Access denied' } });
      }
    } else {
      // Create new conversation
      conversation = await prisma.aIConversation.create({
        data: {
          title: message.substring(0, 50) + (message.length > 50 ? '...' : ''),
          userId: req.user.id,
        },
        include: {
          messages: true,
        },
      });
    }

    // Save user message
    await prisma.aIMessage.create({
      data: {
        role: 'user',
        content: message,
        isVoice: isVoice || false,
        conversationId: conversation.id,
      },
    });

    // Build context from previous messages
    const context = conversation.messages.map((m) => ({
      role: m.role,
      content: m.content,
    }));

    // Get AI response
    const aiResponse = await chatWithGemini(message, context);

    // Save AI response
    const aiMessage = await prisma.aIMessage.create({
      data: {
        role: 'assistant',
        content: aiResponse,
        conversationId: conversation.id,
      },
    });

    // Update conversation timestamp
    await prisma.aIConversation.update({
      where: { id: conversation.id },
      data: { updatedAt: new Date() },
    });

    res.json({
      response: aiResponse,
      conversationId: conversation.id,
      messageId: aiMessage.id,
    });
  } catch (error) {
    console.error('AI chat error:', error);
    res.status(500).json({ error: { message: 'Failed to get AI response' } });
  }
});

// Process voice input (converts to text and gets response)
router.post('/voice', async (req, res) => {
  try {
    const { transcript, conversationId } = req.body;

    if (!transcript) {
      return res.status(400).json({ error: { message: 'Transcript is required' } });
    }

    // Forward to chat endpoint with voice flag
    req.body.message = transcript;
    req.body.isVoice = true;

    // Reuse chat logic
    const { message, isVoice } = req.body;

    let conversation;

    if (conversationId) {
      conversation = await prisma.aIConversation.findUnique({
        where: { id: conversationId },
        include: {
          messages: {
            orderBy: { createdAt: 'asc' },
            take: 20,
          },
        },
      });

      if (!conversation || conversation.userId !== req.user.id) {
        return res.status(403).json({ error: { message: 'Access denied' } });
      }
    } else {
      conversation = await prisma.aIConversation.create({
        data: {
          title: 'Voice Conversation',
          userId: req.user.id,
        },
        include: {
          messages: true,
        },
      });
    }

    await prisma.aIMessage.create({
      data: {
        role: 'user',
        content: message,
        isVoice: true,
        conversationId: conversation.id,
      },
    });

    const context = conversation.messages.map((m) => ({
      role: m.role,
      content: m.content,
    }));

    const aiResponse = await chatWithGemini(message, context);

    const aiMessage = await prisma.aIMessage.create({
      data: {
        role: 'assistant',
        content: aiResponse,
        conversationId: conversation.id,
      },
    });

    await prisma.aIConversation.update({
      where: { id: conversation.id },
      data: { updatedAt: new Date() },
    });

    res.json({
      response: aiResponse,
      conversationId: conversation.id,
      messageId: aiMessage.id,
    });
  } catch (error) {
    console.error('Voice processing error:', error);
    res.status(500).json({ error: { message: 'Failed to process voice input' } });
  }
});

// Get AI suggestions for tasks
router.post('/suggest-tasks', async (req, res) => {
  try {
    const { projectId, context } = req.body;

    const prompt = `Based on the following project context, suggest 3-5 actionable tasks that could help move the project forward:

Context: ${context}

Provide suggestions in JSON format:
[
  { "title": "Task title", "description": "Brief description", "priority": "HIGH/MEDIUM/LOW" }
]`;

    const response = await chatWithGemini(prompt, []);

    // Try to parse JSON from response
    let suggestions;
    try {
      const jsonMatch = response.match(/\[[\s\S]*\]/);
      suggestions = jsonMatch ? JSON.parse(jsonMatch[0]) : [];
    } catch {
      suggestions = [];
    }

    res.json({ suggestions });
  } catch (error) {
    console.error('Suggest tasks error:', error);
    res.status(500).json({ error: { message: 'Failed to generate suggestions' } });
  }
});

export default router;
