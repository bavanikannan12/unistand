import { useState, useEffect, useRef } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Bot, Send, Loader2, MessageSquare, Plus, Trash2, Mic, MicOff } from 'lucide-react';
import api from '@/services/api';
import { useAuthStore } from '@/store/authStore';
import { getInitials } from '@/lib/utils';
import { formatRelativeTime } from '@/lib/utils';
import { toast } from '@/components/ui/use-toast';

export default function AIAssistantPage() {
  const { user } = useAuthStore();
  const [conversations, setConversations] = useState([]);
  const [currentConversationId, setCurrentConversationId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const scrollRef = useRef(null);
  const recognitionRef = useRef(null);

  // Initialize speech recognition
  useEffect(() => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (SpeechRecognition) {
      const recognition = new SpeechRecognition();
      recognition.continuous = false;
      recognition.interimResults = true;
      recognition.lang = 'en-US';

      recognition.onresult = (event) => {
        let finalTranscript = '';
        let interimTranscript = '';

        for (let i = event.resultIndex; i < event.results.length; i++) {
          const transcript = event.results[i][0].transcript;
          if (event.results[i].isFinal) {
            finalTranscript += transcript;
          } else {
            interimTranscript += transcript;
          }
        }

        if (finalTranscript) {
          setInput((prev) => prev + finalTranscript);
        } else if (interimTranscript) {
          // Show interim results with visual feedback
          setInput((prev) => {
            const base = prev.replace(/\[listening...\]$/, '');
            return base + interimTranscript;
          });
        }
      };

      recognition.onend = () => {
        setIsListening(false);
        setInput((prev) => prev.replace(/\[listening...\]$/, ''));
      };

      recognition.onerror = (event) => {
        setIsListening(false);
        if (event.error === 'not-allowed') {
          toast({ title: 'Microphone access denied', description: 'Please allow microphone access in your browser.', variant: 'destructive' });
        } else if (event.error !== 'aborted') {
          toast({ title: 'Voice recognition error', description: event.error, variant: 'destructive' });
        }
      };

      recognitionRef.current = recognition;
    }

    return () => {
      if (recognitionRef.current) {
        recognitionRef.current.abort();
      }
    };
  }, []);

  const toggleVoiceInput = () => {
    if (!recognitionRef.current) {
      toast({ title: 'Voice not supported', description: 'Your browser does not support voice input.', variant: 'destructive' });
      return;
    }

    if (isListening) {
      recognitionRef.current.stop();
      setIsListening(false);
    } else {
      setIsListening(true);
      recognitionRef.current.start();
    }
  };

  useEffect(() => {
    api.get('/api/ai/conversations').then(({ data }) => setConversations(data.conversations || [])).catch(() => setConversations([]));
  }, []);

  useEffect(() => {
    if (!currentConversationId) {
      setMessages([]);
      return;
    }
    setIsLoading(true);
    api
      .get(`/api/ai/conversations/${currentConversationId}`)
      .then(({ data }) => setMessages(data.conversation?.messages || []))
      .catch(() => setMessages([]))
      .finally(() => setIsLoading(false));
  }, [currentConversationId]);

  useEffect(() => {
    scrollRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSend = async (e) => {
    e.preventDefault();
    if (!input.trim() || isSending) return;
    const text = input.trim();
    setInput('');
    setIsSending(true);
    try {
      const { data } = await api.post('/api/ai/chat', {
        message: text,
        conversationId: currentConversationId || undefined,
      });
      if (!currentConversationId) {
        setCurrentConversationId(data.conversationId);
        setConversations((prev) => [
          { id: data.conversationId, title: text.slice(0, 50), _count: { messages: 2 } },
          ...prev,
        ]);
      }
      setMessages((prev) => [
        ...prev,
        { role: 'user', content: text, id: `user-${Date.now()}` },
        { role: 'assistant', content: data.response, id: data.messageId },
      ]);
    } catch (err) {
      toast({ title: 'Failed to get response', variant: 'destructive' });
      setInput(text);
    } finally {
      setIsSending(false);
    }
  };

  const handleNewConversation = () => {
    setCurrentConversationId(null);
    setMessages([]);
    setInput('');
  };

  const handleCreateConversation = async () => {
    try {
      const { data } = await api.post('/api/ai/conversations', { title: 'New conversation' });
      setConversations((prev) => [data.conversation, ...prev]);
      setCurrentConversationId(data.conversation.id);
      setMessages([]);
    } catch {
      toast({ title: 'Failed to create conversation', variant: 'destructive' });
    }
  };

  const handleDeleteConversation = async (id, e) => {
    e?.stopPropagation();
    try {
      await api.delete(`/api/ai/conversations/${id}`);
      setConversations((prev) => prev.filter((c) => c.id !== id));
      if (currentConversationId === id) {
        setCurrentConversationId(null);
        setMessages([]);
      }
    } catch {
      toast({ title: 'Failed to delete', variant: 'destructive' });
    }
  };

  return (
    <div className="flex h-[calc(100vh-6rem)] gap-4">
      <Card className="w-72 shrink-0 flex flex-col min-h-0">
        <CardHeader className="flex flex-row items-center justify-between py-3">
          <CardTitle className="text-sm flex items-center gap-2">
            <MessageSquare className="w-4 h-4" />
            Conversations
          </CardTitle>
          <Button variant="ghost" size="icon" onClick={handleCreateConversation} title="New chat">
            <Plus className="w-4 h-4" />
          </Button>
        </CardHeader>
        <ScrollArea className="flex-1">
          <div className="p-2 space-y-0.5">
            <button
              type="button"
              onClick={handleNewConversation}
              className={`w-full text-left px-3 py-2 rounded-lg flex items-center gap-2 text-sm ${
                !currentConversationId ? 'bg-primary text-primary-foreground' : 'hover:bg-muted'
              }`}
            >
              <Plus className="w-4 h-4 shrink-0" />
              New conversation
            </button>
            {conversations.map((conv) => (
              <div
                key={conv.id}
                className={`group flex items-center gap-2 px-3 py-2 rounded-lg cursor-pointer ${
                  currentConversationId === conv.id ? 'bg-primary/10 text-primary' : 'hover:bg-muted'
                }`}
              >
                <button
                  type="button"
                  onClick={() => setCurrentConversationId(conv.id)}
                  className="flex-1 min-w-0 text-left text-sm truncate"
                >
                  {conv.title || 'New conversation'}
                </button>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-7 w-7 opacity-0 group-hover:opacity-100"
                  onClick={(e) => handleDeleteConversation(conv.id, e)}
                >
                  <Trash2 className="w-3 h-3" />
                </Button>
              </div>
            ))}
          </div>
        </ScrollArea>
      </Card>

      <Card className="flex-1 flex flex-col min-h-0">
        <CardHeader className="border-b py-3">
          <CardTitle className="flex items-center gap-2">
            <Bot className="w-5 h-5 text-primary" />
            AI Assistant
          </CardTitle>
          <p className="text-sm text-muted-foreground mt-1">
            Ask about tasks, standups, planning, or get suggestions.
          </p>
        </CardHeader>
        <ScrollArea className="flex-1 p-4">
          {isLoading ? (
            <div className="flex justify-center py-8">
              <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
            </div>
          ) : messages.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-center text-muted-foreground">
              <Bot className="w-12 h-12 mb-4 opacity-50" />
              <p className="mb-2">Start a conversation</p>
              <p className="text-sm max-w-md">
                Try: &quot;Suggest tasks for our sprint&quot; or &quot;Summarize my standup updates.&quot;
              </p>
            </div>
          ) : (
            <div className="space-y-6">
              {messages.map((msg) => (
                <div key={msg.id} className={`flex gap-3 ${msg.role === 'user' ? 'justify-end' : ''}`}>
                  {msg.role === 'assistant' && (
                    <Avatar className="w-8 h-8 shrink-0 bg-primary/10">
                      <AvatarFallback>
                        <Bot className="w-4 h-4 text-primary" />
                      </AvatarFallback>
                    </Avatar>
                  )}
                  <div
                    className={`max-w-[80%] rounded-lg px-4 py-2 ${
                      msg.role === 'user' ? 'bg-primary text-primary-foreground' : 'bg-muted border'
                    }`}
                  >
                    <p className="text-sm whitespace-pre-wrap break-words">{msg.content}</p>
                    {msg.createdAt && (
                      <p className="text-xs opacity-70 mt-1">{formatRelativeTime(msg.createdAt)}</p>
                    )}
                  </div>
                  {msg.role === 'user' && (
                    <Avatar className="w-8 h-8 shrink-0">
                      <AvatarFallback className="text-xs">{getInitials(user?.name || 'U')}</AvatarFallback>
                    </Avatar>
                  )}
                </div>
              ))}
              <div ref={scrollRef} />
            </div>
          )}
        </ScrollArea>
        <div className="p-4 border-t">
          <form onSubmit={handleSend} className="flex gap-2">
            <Textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={isListening ? "Listening..." : "Type your message or click mic to speak..."}
              disabled={isSending}
              className={`min-h-[44px] max-h-32 resize-none ${isListening ? 'border-red-500 ring-2 ring-red-200' : ''}`}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handleSend(e);
                }
              }}
            />
            <Button
              type="button"
              variant={isListening ? "destructive" : "outline"}
              onClick={toggleVoiceInput}
              disabled={isSending}
              className="shrink-0"
              title={isListening ? "Stop listening" : "Start voice input"}
            >
              {isListening ? <MicOff className="w-4 h-4 animate-pulse" /> : <Mic className="w-4 h-4" />}
            </Button>
            <Button type="submit" disabled={isSending || !input.trim()} className="shrink-0">
              {isSending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
            </Button>
          </form>
          {isListening && (
            <p className="text-xs text-red-500 mt-2 flex items-center gap-1">
              <span className="w-2 h-2 bg-red-500 rounded-full animate-pulse" />
              Listening... Speak now
            </p>
          )}
        </div>
      </Card>
    </div>
  );
}
