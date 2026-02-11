import jwt from 'jsonwebtoken';
import prisma from '../config/database.js';
import bcrypt from 'bcryptjs';

const DEFAULT_EMAIL = 'default@unistand.local';

export const generateToken = (user) => {
  return jwt.sign(
    { userId: user.id, email: user.email },
    process.env.JWT_SECRET || 'default-secret-change-me',
    { expiresIn: '365d' }
  );
};

// Get or create default user with full setup
const getOrCreateDefaultUser = async () => {
  let user = await prisma.user.findUnique({
    where: { email: DEFAULT_EMAIL },
    select: {
      id: true,
      email: true,
      name: true,
      avatar: true,
      role: true,
    },
  });

  if (!user) {
    console.log('Creating default user...');

    // Create default user
    const hashedPassword = await bcrypt.hash('default123', 10);
    const newUser = await prisma.user.create({
      data: {
        email: DEFAULT_EMAIL,
        password: hashedPassword,
        name: 'User',
      },
    });

    // Create default organization
    const org = await prisma.organization.create({
      data: {
        name: 'My Workspace',
        slug: `workspace-${Date.now()}`,
        description: 'Default workspace',
        ownerId: newUser.id,
      },
    });

    // Add user as admin member
    await prisma.organizationMember.create({
      data: {
        organizationId: org.id,
        userId: newUser.id,
        role: 'ADMIN',
      },
    });

    // Create sample project
    const project = await prisma.project.create({
      data: {
        name: 'My First Project',
        description: 'A sample project to get you started',
        color: '#6366f1',
        organizationId: org.id,
      },
    });

    // Create sample tasks
    await prisma.task.createMany({
      data: [
        {
          title: 'Welcome to UniStand!',
          description: 'This is your first task. Drag it to different columns!',
          status: 'TODO',
          priority: 'MEDIUM',
          position: 0,
          projectId: project.id,
          creatorId: newUser.id,
        },
        {
          title: 'Explore the Kanban board',
          description: 'Click on tasks to see details and add comments.',
          status: 'TODO',
          priority: 'LOW',
          position: 1,
          projectId: project.id,
          creatorId: newUser.id,
        },
        {
          title: 'Create your own tasks',
          description: 'Click the + button to add new tasks.',
          status: 'IN_PROGRESS',
          priority: 'HIGH',
          position: 0,
          projectId: project.id,
          creatorId: newUser.id,
        },
      ],
    });

    // Create general channel
    await prisma.channel.create({
      data: {
        name: 'general',
        description: 'General discussion',
        type: 'PUBLIC',
        organizationId: org.id,
      },
    });

    // Create sample AI conversations
    const conv1 = await prisma.aIConversation.create({
      data: {
        title: 'Sprint Planning Help',
        userId: newUser.id,
      },
    });

    await prisma.aIMessage.createMany({
      data: [
        {
          conversationId: conv1.id,
          role: 'user',
          content: 'Can you help me plan our next sprint?',
        },
        {
          conversationId: conv1.id,
          role: 'assistant',
          content: 'Of course! Here are some tips for effective sprint planning:\n\n1. **Review the backlog** - Prioritize items based on business value\n2. **Set clear goals** - Define what success looks like for this sprint\n3. **Estimate tasks** - Use story points or time estimates\n4. **Don\'t overcommit** - Leave buffer for unexpected issues\n5. **Break down large tasks** - Aim for tasks completable in 1-2 days\n\nWould you like me to help you break down specific features or estimate tasks?',
        },
        {
          conversationId: conv1.id,
          role: 'user',
          content: 'What\'s a good sprint velocity for a team of 4?',
        },
        {
          conversationId: conv1.id,
          role: 'assistant',
          content: 'Sprint velocity varies by team, but here are some guidelines for a 4-person team:\n\n**Starting point:**\n- New teams: 20-30 story points per 2-week sprint\n- Established teams: 30-50 story points\n\n**Factors that affect velocity:**\n- Team experience and skill levels\n- Technical debt in the codebase\n- Meeting overhead\n- Holidays/PTO\n\n**Tips:**\n- Track velocity over 3-4 sprints before setting targets\n- Focus on consistency over high numbers\n- Adjust based on actual completion rates\n\nWould you like help setting up sprint tracking in your project?',
        },
      ],
    });

    const conv2 = await prisma.aIConversation.create({
      data: {
        title: 'Code Review Best Practices',
        userId: newUser.id,
      },
    });

    await prisma.aIMessage.createMany({
      data: [
        {
          conversationId: conv2.id,
          role: 'user',
          content: 'What are the best practices for code reviews?',
        },
        {
          conversationId: conv2.id,
          role: 'assistant',
          content: 'Here are key code review best practices:\n\n**For Reviewers:**\n- Review within 24 hours\n- Focus on logic, not style (use linters for that)\n- Ask questions instead of making demands\n- Praise good code, not just criticize\n- Keep reviews under 400 lines when possible\n\n**For Authors:**\n- Write clear PR descriptions\n- Self-review before requesting\n- Keep PRs small and focused\n- Respond to feedback constructively\n\n**What to look for:**\n- Security vulnerabilities\n- Edge cases and error handling\n- Test coverage\n- Code readability\n- Performance implications\n\nWant me to create a code review checklist for your team?',
        },
      ],
    });

    const conv3 = await prisma.aIConversation.create({
      data: {
        title: 'Daily Standup Tips',
        userId: newUser.id,
      },
    });

    await prisma.aIMessage.createMany({
      data: [
        {
          conversationId: conv3.id,
          role: 'user',
          content: 'How can we make our daily standups more effective?',
        },
        {
          conversationId: conv3.id,
          role: 'assistant',
          content: 'Here are tips for effective daily standups:\n\n**Keep it short:**\n- 15 minutes max\n- Each person speaks for 1-2 minutes\n- Stand up (if in person) to keep it brief\n\n**Structure:**\n1. What did I complete yesterday?\n2. What will I work on today?\n3. Any blockers?\n\n**Best practices:**\n- Same time every day\n- Start on time, even if people are missing\n- Take detailed discussions offline\n- Focus on commitments, not status reports\n- Use a timer if needed\n\n**Remote teams:**\n- Use video when possible\n- Consider async standups for timezone differences\n- Use tools like UniStand to track updates!\n\nThe Standup feature in UniStand can help you track these updates. Would you like tips on using it?',
        },
      ],
    });

    console.log('Default user and sample data created successfully!');

    user = {
      id: newUser.id,
      email: newUser.email,
      name: newUser.name,
      avatar: null,
      role: newUser.role,
    };
  }

  return user;
};

export const authenticateToken = async (req, res, next) => {
  try {
    // Always get or create default user - no auth required
    const user = await getOrCreateDefaultUser();

    if (!user) {
      return res.status(500).json({ error: { message: 'Failed to initialize user' } });
    }

    req.user = user;
    next();
  } catch (error) {
    console.error('Auth error:', error);
    return res.status(500).json({ error: { message: 'Server error: ' + error.message } });
  }
};

export const optionalAuth = async (req, res, next) => {
  try {
    req.user = await getOrCreateDefaultUser();
    next();
  } catch (error) {
    console.error('Optional auth error:', error);
    next();
  }
};
