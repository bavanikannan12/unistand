import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Label } from '@/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Settings,
  User,
  Building2,
  Plus,
  Loader2,
  Moon,
  Sun,
  LogOut,
} from 'lucide-react';
import { useAuthStore } from '@/store/authStore';
import { getInitials } from '@/lib/utils';
import api from '@/services/api';
import { toast } from '@/components/ui/use-toast';

export default function SettingsPage() {
  const { user, updateUser, logout } = useAuthStore();
  const [name, setName] = useState('');
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [organizations, setOrganizations] = useState([]);
  const [newOrgName, setNewOrgName] = useState('');
  const [isCreatingOrg, setIsCreatingOrg] = useState(false);
  const [theme, setTheme] = useState(() => localStorage.getItem('theme') || 'dark');

  useEffect(() => {
    if (user) {
      setName(user.name || '');
    }
  }, [user]);

  useEffect(() => {
    api
      .get('/api/users/organizations')
      .then(({ data }) => setOrganizations(data.organizations || []))
      .catch(() => setOrganizations([]));
  }, []);

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setIsSavingProfile(true);
    try {
      const { data } = await api.put('/api/users/me', { name });
      updateUser(data.user);
      toast({ title: 'Profile updated' });
    } catch {
      toast({ title: 'Failed to update profile', variant: 'destructive' });
    } finally {
      setIsSavingProfile(false);
    }
  };

  const handleCreateOrg = async (e) => {
    e.preventDefault();
    if (!newOrgName.trim()) return;
    setIsCreatingOrg(true);
    try {
      const { data } = await api.post('/api/users/organizations', {
        name: newOrgName.trim(),
      });
      setOrganizations((prev) => [data.organization, ...prev]);
      setNewOrgName('');
      toast({ title: 'Organization created' });
    } catch {
      toast({ title: 'Failed to create organization', variant: 'destructive' });
    } finally {
      setIsCreatingOrg(false);
    }
  };

  const toggleTheme = () => {
    const next = theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
    localStorage.setItem('theme', next);
    document.documentElement.classList.toggle('dark', next === 'dark');
    toast({ title: `Theme set to ${next}` });
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Settings</h1>
        <p className="text-muted-foreground">Manage your account and preferences</p>
      </div>

      <Tabs defaultValue="profile">
        <TabsList>
          <TabsTrigger value="profile" className="gap-2">
            <User className="w-4 h-4" />
            Profile
          </TabsTrigger>
          <TabsTrigger value="organization" className="gap-2">
            <Building2 className="w-4 h-4" />
            Organization
          </TabsTrigger>
          <TabsTrigger value="appearance" className="gap-2">
            {theme === 'dark' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
            Appearance
          </TabsTrigger>
        </TabsList>

        <TabsContent value="profile" className="mt-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <User className="w-5 h-5" />
                Profile
              </CardTitle>
              <p className="text-sm text-muted-foreground">
                Update your display name and avatar (avatar from OAuth provider).
              </p>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="flex items-center gap-4">
                <Avatar className="w-16 h-16">
                  <AvatarImage src={user?.avatar} />
                  <AvatarFallback className="text-lg">{getInitials(user?.name || 'U')}</AvatarFallback>
                </Avatar>
                <div>
                  <p className="font-medium">{user?.name}</p>
                  <p className="text-sm text-muted-foreground">{user?.email}</p>
                </div>
              </div>
              <form onSubmit={handleSaveProfile} className="space-y-4 max-w-md">
                <div>
                  <Label htmlFor="name">Display name</Label>
                  <Input
                    id="name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="mt-1"
                  />
                </div>
                <Button type="submit" disabled={isSavingProfile}>
                  {isSavingProfile ? (
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  ) : null}
                  Save changes
                </Button>
              </form>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="organization" className="mt-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Building2 className="w-5 h-5" />
                Organizations
              </CardTitle>
              <p className="text-sm text-muted-foreground">
                Create an organization to start projects, channels, and invite members.
              </p>
            </CardHeader>
            <CardContent className="space-y-6">
              <form onSubmit={handleCreateOrg} className="flex gap-2 max-w-md">
                <Input
                  value={newOrgName}
                  onChange={(e) => setNewOrgName(e.target.value)}
                  placeholder="Organization name"
                />
                <Button type="submit" disabled={isCreatingOrg || !newOrgName.trim()}>
                  {isCreatingOrg ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
                  Create
                </Button>
              </form>
              <div className="space-y-2">
                {organizations.length === 0 ? (
                  <p className="text-muted-foreground text-sm">No organizations yet.</p>
                ) : (
                  organizations.map((org) => (
                    <div
                      key={org.id}
                      className="flex items-center justify-between p-3 rounded-lg border"
                    >
                      <div>
                        <p className="font-medium">{org.name}</p>
                        <p className="text-sm text-muted-foreground">
                          {org._count?.members ?? 0} members · {org._count?.projects ?? 0} projects
                        </p>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="appearance" className="mt-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Settings className="w-5 h-5" />
                Appearance
              </CardTitle>
              <p className="text-sm text-muted-foreground">
                Switch between light and dark theme.
              </p>
            </CardHeader>
            <CardContent>
              <Button variant="outline" onClick={toggleTheme} className="gap-2">
                {theme === 'dark' ? (
                  <>
                    <Sun className="w-4 h-4" />
                    Switch to light
                  </>
                ) : (
                  <>
                    <Moon className="w-4 h-4" />
                    Switch to dark
                  </>
                )}
              </Button>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <Card className="border-destructive/50">
        <CardContent className="pt-6">
          <Button variant="outline" onClick={logout} className="gap-2 text-destructive hover:text-destructive">
            <LogOut className="w-4 h-4" />
            Sign out
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
