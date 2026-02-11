import { useState, useEffect, useRef } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import {
  MessageSquare,
  Plus,
  Hash,
  Send,
  Loader2,
  Users,
} from 'lucide-react';
import { getInitials, formatRelativeTime } from '@/lib/utils';
import api from '@/services/api';
import socketService from '@/services/socket';
import { useAuthStore } from '@/store/authStore';
import { toast } from '@/components/ui/use-toast';

export default function ChatPage() {
  const { user } = useAuthStore();
  const [organizations, setOrganizations] = useState([]);
  const [selectedOrgId, setSelectedOrgId] = useState('');
  const [channels, setChannels] = useState([]);
  const [selectedChannel, setSelectedChannel] = useState(null);
  const [messages, setMessages] = useState([]);
  const [newMessage, setNewMessage] = useState('');
  const [isLoadingChannels, setIsLoadingChannels] = useState(false);
  const [isLoadingMessages, setIsLoadingMessages] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [showNewChannel, setShowNewChannel] = useState(false);
  const [newChannelName, setNewChannelName] = useState('');
  const scrollRef = useRef(null);

  // Fetch user's organizations (with memberships from /auth/me we don't have orgs; use users API)
  useEffect(() => {
    api
      .get('/api/users/organizations')
      .then(({ data }) => {
        setOrganizations(data.organizations || []);
        if (data.organizations?.length > 0 && !selectedOrgId) {
          setSelectedOrgId(data.organizations[0].id);
        }
      })
      .catch(() => setOrganizations([]));
  }, []);

  useEffect(() => {
    if (!selectedOrgId) {
      setChannels([]);
      setSelectedChannel(null);
      return;
    }
    setIsLoadingChannels(true);
    api
      .get('/api/channels', { params: { organizationId: selectedOrgId } })
      .then(({ data }) => {
        setChannels(data.channels || []);
        setSelectedChannel(null);
      })
      .catch(() => setChannels([]))
      .finally(() => setIsLoadingChannels(false));
  }, [selectedOrgId]);

  useEffect(() => {
    if (!selectedChannel) {
      setMessages([]);
      return;
    }
    setIsLoadingMessages(true);
    api
      .get(`/api/channels/${selectedChannel.id}/messages`)
      .then(({ data }) => setMessages(data.messages || []))
      .catch(() => setMessages([]))
      .finally(() => setIsLoadingMessages(false));

    socketService.connect();
    socketService.joinChannel(selectedChannel.id);
    const onNewMessage = (msg) => {
      if (msg.channelId === selectedChannel.id) {
        setMessages((prev) =>
          prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]
        );
      }
    };
    socketService.onNewMessage(onNewMessage);

    return () => {
      socketService.leaveChannel(selectedChannel.id);
      socketService.off('message:new', onNewMessage);
    };
  }, [selectedChannel?.id]);

  useEffect(() => {
    scrollRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSendMessage = async (e) => {
    e.preventDefault();
    if (!newMessage.trim() || !selectedChannel || isSending) return;

    setIsSending(true);
    try {
      const { data } = await api.post(`/api/channels/${selectedChannel.id}/messages`, {
        content: newMessage.trim(),
      });
      setMessages((prev) => [...prev, data.message]);
      setNewMessage('');
    } catch (err) {
      toast({ title: 'Failed to send message', variant: 'destructive' });
    } finally {
      setIsSending(false);
    }
  };

  const handleCreateChannel = async (e) => {
    e.preventDefault();
    if (!newChannelName.trim() || !selectedOrgId) return;
    try {
      const { data } = await api.post('/api/channels', {
        name: newChannelName.trim(),
        organizationId: selectedOrgId,
      });
      setChannels((prev) => [data.channel, ...prev]);
      setNewChannelName('');
      setShowNewChannel(false);
      toast({ title: 'Channel created' });
    } catch (err) {
      toast({ title: 'Failed to create channel', variant: 'destructive' });
    }
  };

  if (organizations.length === 0) {
    return (
      <div className="space-y-6">
        <h1 className="text-3xl font-bold">Chat</h1>
        <Card>
          <CardContent className="py-12 text-center">
            <MessageSquare className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
            <p className="text-muted-foreground mb-4">
              Create or join an organization to use chat. Go to Settings to create one.
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="flex h-[calc(100vh-6rem)] gap-4">
      {/* Sidebar: org + channels */}
      <div className="w-64 shrink-0 flex flex-col gap-2">
        <Card>
          <CardHeader className="py-3">
            <CardTitle className="text-sm flex items-center gap-2">
              <Users className="w-4 h-4" />
              Workspace
            </CardTitle>
          </CardHeader>
          <CardContent className="py-0 pb-3">
            <select
              value={selectedOrgId}
              onChange={(e) => setSelectedOrgId(e.target.value)}
              className="w-full rounded-md border bg-background px-3 py-2 text-sm"
            >
              {organizations.map((org) => (
                <option key={org.id} value={org.id}>
                  {org.name}
                </option>
              ))}
            </select>
          </CardContent>
        </Card>

        <Card className="flex-1 flex flex-col min-h-0">
          <CardHeader className="flex flex-row items-center justify-between py-3">
            <CardTitle className="text-sm flex items-center gap-2">
              <Hash className="w-4 h-4" />
              Channels
            </CardTitle>
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8"
              onClick={() => setShowNewChannel(true)}
            >
              <Plus className="w-4 h-4" />
            </Button>
          </CardHeader>
          <CardContent className="py-0 flex-1 overflow-auto">
            {showNewChannel ? (
              <form onSubmit={handleCreateChannel} className="flex gap-2 p-2">
                <Input
                  value={newChannelName}
                  onChange={(e) => setNewChannelName(e.target.value)}
                  placeholder="Channel name"
                  className="flex-1"
                  autoFocus
                />
                <Button type="submit" size="sm">
                  Add
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setShowNewChannel(false)}
                >
                  Cancel
                </Button>
              </form>
            ) : null}
            {isLoadingChannels ? (
              <div className="flex justify-center py-4">
                <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
              </div>
            ) : (
              <div className="space-y-0.5 pb-4">
                {channels.map((ch) => (
                  <button
                    key={ch.id}
                    onClick={() => setSelectedChannel(ch)}
                    className={`w-full text-left px-3 py-2 rounded-lg flex items-center gap-2 text-sm ${
                      selectedChannel?.id === ch.id
                        ? 'bg-primary text-primary-foreground'
                        : 'hover:bg-muted'
                    }`}
                  >
                    <Hash className="w-4 h-4 shrink-0" />
                    <span className="truncate">{ch.name}</span>
                    {ch._count?.messages != null && (
                      <span className="ml-auto text-xs opacity-70">{ch._count.messages}</span>
                    )}
                  </button>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Main: messages */}
      <Card className="flex-1 flex flex-col min-h-0">
        {selectedChannel ? (
          <>
            <CardHeader className="border-b py-3">
              <CardTitle className="text-lg flex items-center gap-2">
                <Hash className="w-5 h-5" />
                {selectedChannel.name}
              </CardTitle>
            </CardHeader>
            <ScrollArea className="flex-1 p-4">
              {isLoadingMessages ? (
                <div className="flex justify-center py-8">
                  <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
                </div>
              ) : (
                <div className="space-y-4">
                  {messages.map((msg) => (
                    <div key={msg.id} className="flex gap-3">
                      <Avatar className="w-8 h-8 shrink-0">
                        <AvatarImage src={msg.user?.avatar} />
                        <AvatarFallback className="text-xs">
                          {getInitials(msg.user?.name || 'U')}
                        </AvatarFallback>
                      </Avatar>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-baseline gap-2">
                          <span className="font-medium text-sm">{msg.user?.name}</span>
                          <span className="text-xs text-muted-foreground">
                            {formatRelativeTime(msg.createdAt)}
                          </span>
                        </div>
                        <p className="text-sm whitespace-pre-wrap break-words mt-0.5">{msg.content}</p>
                      </div>
                    </div>
                  ))}
                  <div ref={scrollRef} />
                </div>
              )}
            </ScrollArea>
            <div className="p-4 border-t">
              <form onSubmit={handleSendMessage} className="flex gap-2">
                <Input
                  value={newMessage}
                  onChange={(e) => setNewMessage(e.target.value)}
                  placeholder="Type a message..."
                  disabled={isSending}
                  className="flex-1"
                />
                <Button type="submit" disabled={isSending || !newMessage.trim()}>
                  {isSending ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Send className="w-4 h-4" />
                  )}
                </Button>
              </form>
            </div>
          </>
        ) : (
          <div className="flex-1 flex items-center justify-center text-muted-foreground">
            <div className="text-center">
              <MessageSquare className="w-12 h-12 mx-auto mb-4 opacity-50" />
              <p>Select a channel or create one to start chatting.</p>
            </div>
          </div>
        )}
      </Card>
    </div>
  );
}
