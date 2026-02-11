import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useProjectStore } from '@/store/projectStore';
import { useAuthStore } from '@/store/authStore';
import { ListChecks, Send, Sparkles, SmilePlus, Loader2 } from 'lucide-react';
import { getInitials, formatDate } from '@/lib/utils';
import { toast } from '@/components/ui/use-toast';
import api from '@/services/api';

const moodEmojis = ['😫', '😕', '😐', '🙂', '😄'];

export default function StandupsPage() {
  const { projects, fetchProjects } = useProjectStore();
  const { user } = useAuthStore();
  const [selectedProject, setSelectedProject] = useState('');
  const [standup, setStandup] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isGeneratingSummary, setIsGeneratingSummary] = useState(false);
  const [formData, setFormData] = useState({
    yesterday: '',
    today: '',
    blockers: '',
    mood: 3,
  });

  useEffect(() => {
    fetchProjects();
  }, [fetchProjects]);

  useEffect(() => {
    if (projects.length > 0 && !selectedProject) {
      setSelectedProject(projects[0].id);
    }
  }, [projects, selectedProject]);

  useEffect(() => {
    if (selectedProject) {
      fetchTodayStandup();
    }
  }, [selectedProject]);

  const fetchTodayStandup = async () => {
    if (!selectedProject) return;

    setIsLoading(true);
    try {
      const { data } = await api.get(`/api/standups/today/${selectedProject}`);
      setStandup(data.standup);

      if (data.userResponse) {
        setFormData({
          yesterday: data.userResponse.yesterday,
          today: data.userResponse.today,
          blockers: data.userResponse.blockers || '',
          mood: data.userResponse.mood,
        });
      }
    } catch (error) {
      console.error('Failed to fetch standup:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = async () => {
    if (!formData.yesterday.trim() || !formData.today.trim()) {
      toast({
        title: 'Required fields missing',
        description: 'Please fill in yesterday and today fields',
        variant: 'destructive',
      });
      return;
    }

    setIsSubmitting(true);
    try {
      await api.post(`/api/standups/${standup.id}/respond`, formData);
      toast({ title: 'Standup submitted successfully!' });
      fetchTodayStandup();
    } catch (error) {
      toast({ title: 'Failed to submit standup', variant: 'destructive' });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleGenerateSummary = async () => {
    if (!standup?.responses?.length) {
      toast({ title: 'No responses to summarize', variant: 'destructive' });
      return;
    }

    setIsGeneratingSummary(true);
    try {
      const { data } = await api.post(`/api/standups/${standup.id}/summary`);
      setStandup({ ...standup, aiSummary: data.summary });
      toast({ title: 'AI summary generated!' });
    } catch (error) {
      toast({ title: 'Failed to generate summary', variant: 'destructive' });
    } finally {
      setIsGeneratingSummary(false);
    }
  };

  const hasSubmitted = standup?.responses?.some((r) => r.user.id === user?.id);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">Daily Standups</h1>
          <p className="text-muted-foreground">Share your progress and blockers</p>
        </div>
        <Select value={selectedProject} onValueChange={setSelectedProject}>
          <SelectTrigger className="w-[200px]">
            <SelectValue placeholder="Select project" />
          </SelectTrigger>
          <SelectContent>
            {projects.map((project) => (
              <SelectItem key={project.id} value={project.id}>
                {project.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <Tabs defaultValue="submit">
        <TabsList>
          <TabsTrigger value="submit">Submit Standup</TabsTrigger>
          <TabsTrigger value="team">Team Updates</TabsTrigger>
          <TabsTrigger value="summary">AI Summary</TabsTrigger>
        </TabsList>

        <TabsContent value="submit" className="mt-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ListChecks className="w-5 h-5" />
                Today's Standup - {formatDate(new Date())}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              {isLoading ? (
                <div className="flex items-center justify-center py-8">
                  <Loader2 className="w-6 h-6 animate-spin" />
                </div>
              ) : (
                <>
                  <div>
                    <label className="text-sm font-medium">
                      What did you accomplish yesterday? *
                    </label>
                    <Textarea
                      value={formData.yesterday}
                      onChange={(e) => setFormData({ ...formData, yesterday: e.target.value })}
                      placeholder="- Completed user authentication feature&#10;- Fixed navigation bug&#10;- Code review for team"
                      className="mt-2 min-h-[100px]"
                    />
                  </div>

                  <div>
                    <label className="text-sm font-medium">
                      What will you work on today? *
                    </label>
                    <Textarea
                      value={formData.today}
                      onChange={(e) => setFormData({ ...formData, today: e.target.value })}
                      placeholder="- Start dashboard redesign&#10;- API integration testing&#10;- Team sync meeting"
                      className="mt-2 min-h-[100px]"
                    />
                  </div>

                  <div>
                    <label className="text-sm font-medium">Any blockers?</label>
                    <Textarea
                      value={formData.blockers}
                      onChange={(e) => setFormData({ ...formData, blockers: e.target.value })}
                      placeholder="Waiting for design specs, need access to staging..."
                      className="mt-2"
                    />
                  </div>

                  <div>
                    <label className="text-sm font-medium flex items-center gap-2">
                      <SmilePlus className="w-4 h-4" />
                      How are you feeling today?
                    </label>
                    <div className="flex gap-2 mt-2">
                      {moodEmojis.map((emoji, index) => (
                        <button
                          key={index}
                          onClick={() => setFormData({ ...formData, mood: index + 1 })}
                          className={`text-3xl p-2 rounded-lg transition-all ${
                            formData.mood === index + 1
                              ? 'bg-primary/20 scale-110'
                              : 'hover:bg-muted'
                          }`}
                        >
                          {emoji}
                        </button>
                      ))}
                    </div>
                  </div>

                  <Button
                    onClick={handleSubmit}
                    disabled={isSubmitting}
                    className="w-full"
                  >
                    {isSubmitting ? (
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    ) : (
                      <Send className="w-4 h-4 mr-2" />
                    )}
                    {hasSubmitted ? 'Update Standup' : 'Submit Standup'}
                  </Button>
                </>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="team" className="mt-6">
          <Card>
            <CardHeader>
              <CardTitle>Team Updates</CardTitle>
            </CardHeader>
            <CardContent>
              {standup?.responses?.length > 0 ? (
                <div className="space-y-6">
                  {standup.responses.map((response) => (
                    <div key={response.id} className="border-b pb-6 last:border-0">
                      <div className="flex items-center gap-3 mb-4">
                        <Avatar>
                          <AvatarImage src={response.user.avatar} />
                          <AvatarFallback>{getInitials(response.user.name)}</AvatarFallback>
                        </Avatar>
                        <div>
                          <p className="font-medium">{response.user.name}</p>
                          <p className="text-sm text-muted-foreground">
                            {moodEmojis[response.mood - 1]} Mood: {response.mood}/5
                          </p>
                        </div>
                      </div>

                      <div className="space-y-3 pl-12">
                        <div>
                          <Badge variant="outline" className="mb-1">Yesterday</Badge>
                          <p className="text-sm whitespace-pre-wrap">{response.yesterday}</p>
                        </div>
                        <div>
                          <Badge variant="outline" className="mb-1">Today</Badge>
                          <p className="text-sm whitespace-pre-wrap">{response.today}</p>
                        </div>
                        {response.blockers && (
                          <div>
                            <Badge variant="destructive" className="mb-1">Blockers</Badge>
                            <p className="text-sm whitespace-pre-wrap">{response.blockers}</p>
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-muted-foreground text-center py-8">
                  No team updates yet. Be the first to submit!
                </p>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="summary" className="mt-6">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle className="flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-primary" />
                AI-Powered Summary
              </CardTitle>
              <Button
                onClick={handleGenerateSummary}
                disabled={isGeneratingSummary || !standup?.responses?.length}
              >
                {isGeneratingSummary ? (
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                ) : (
                  <Sparkles className="w-4 h-4 mr-2" />
                )}
                Generate Summary
              </Button>
            </CardHeader>
            <CardContent>
              {standup?.aiSummary ? (
                <div className="prose dark:prose-invert max-w-none">
                  <p className="whitespace-pre-wrap">{standup.aiSummary}</p>
                </div>
              ) : (
                <div className="text-center py-8">
                  <Sparkles className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
                  <p className="text-muted-foreground">
                    Click "Generate Summary" to create an AI-powered summary of today's standups.
                  </p>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
