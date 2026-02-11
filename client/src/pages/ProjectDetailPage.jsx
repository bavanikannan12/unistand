import { useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useProjectStore } from '@/store/projectStore';
import {
  ArrowLeft,
  FolderKanban,
  ListChecks,
  FileText,
  Settings,
  BarChart3,
} from 'lucide-react';

export default function ProjectDetailPage() {
  const { projectId } = useParams();
  const { currentProject, fetchProject, isLoading } = useProjectStore();

  useEffect(() => {
    if (projectId) {
      fetchProject(projectId);
    }
  }, [projectId, fetchProject]);

  if (isLoading || !currentProject) {
    return (
      <div className="space-y-6">
        <div className="h-8 w-48 bg-muted animate-pulse rounded" />
        <div className="h-64 bg-muted animate-pulse rounded-xl" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-4">
        <Link to="/projects">
          <Button variant="ghost" size="icon">
            <ArrowLeft className="w-5 h-5" />
          </Button>
        </Link>
        <div className="flex items-center gap-3">
          <div
            className="w-12 h-12 rounded-xl flex items-center justify-center"
            style={{ backgroundColor: `${currentProject.color}20` }}
          >
            <FolderKanban className="w-6 h-6" style={{ color: currentProject.color }} />
          </div>
          <div>
            <h1 className="text-2xl font-bold">{currentProject.name}</h1>
            <p className="text-muted-foreground">{currentProject.organization?.name}</p>
          </div>
        </div>
        <Badge className="ml-auto" variant={currentProject.status === 'ACTIVE' ? 'default' : 'secondary'}>
          {currentProject.status}
        </Badge>
      </div>

      {/* Quick Actions */}
      <div className="flex gap-2">
        <Link to={`/projects/${projectId}/kanban`}>
          <Button>
            <FolderKanban className="w-4 h-4 mr-2" />
            Open Kanban Board
          </Button>
        </Link>
        <Link to="/standups">
          <Button variant="outline">
            <ListChecks className="w-4 h-4 mr-2" />
            View Standups
          </Button>
        </Link>
        <Link to="/documents">
          <Button variant="outline">
            <FileText className="w-4 h-4 mr-2" />
            Documents
          </Button>
        </Link>
      </div>

      {/* Tabs */}
      <Tabs defaultValue="overview">
        <TabsList>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="sprints">Sprints</TabsTrigger>
          <TabsTrigger value="settings">Settings</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="space-y-6 mt-6">
          {/* Stats */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <Card>
              <CardContent className="pt-6">
                <div className="text-2xl font-bold">{currentProject._count?.tasks || 0}</div>
                <p className="text-sm text-muted-foreground">Total Tasks</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-6">
                <div className="text-2xl font-bold text-green-500">0</div>
                <p className="text-sm text-muted-foreground">Completed</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-6">
                <div className="text-2xl font-bold text-yellow-500">0</div>
                <p className="text-sm text-muted-foreground">In Progress</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-6">
                <div className="text-2xl font-bold">{currentProject._count?.documents || 0}</div>
                <p className="text-sm text-muted-foreground">Documents</p>
              </CardContent>
            </Card>
          </div>

          {/* Description */}
          <Card>
            <CardHeader>
              <CardTitle>Description</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-muted-foreground">
                {currentProject.description || 'No description provided.'}
              </p>
            </CardContent>
          </Card>

          {/* Recent Activity */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <BarChart3 className="w-5 h-5" />
                Recent Activity
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-muted-foreground text-center py-8">
                No recent activity to display
              </p>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="sprints" className="mt-6">
          <Card>
            <CardHeader>
              <CardTitle>Sprints</CardTitle>
            </CardHeader>
            <CardContent>
              {currentProject.sprints?.length > 0 ? (
                <div className="space-y-4">
                  {currentProject.sprints.map((sprint) => (
                    <div key={sprint.id} className="p-4 border rounded-lg">
                      <h3 className="font-semibold">{sprint.name}</h3>
                      <p className="text-sm text-muted-foreground">{sprint.goal}</p>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-muted-foreground text-center py-8">
                  No sprints created yet
                </p>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="settings" className="mt-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Settings className="w-5 h-5" />
                Project Settings
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-muted-foreground">
                Project settings and configuration options will be available here.
              </p>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
