import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { ScrollArea } from '@/components/ui/scroll-area';
import {
  FileText,
  Plus,
  FolderOpen,
  Loader2,
  Save,
  Trash2,
  ChevronRight,
  ChevronDown,
} from 'lucide-react';
import { useProjectStore } from '@/store/projectStore';
import api from '@/services/api';
import { toast } from '@/components/ui/use-toast';
import { formatDateTime } from '@/lib/utils';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';

export default function DocumentsPage() {
  const { projects, fetchProjects } = useProjectStore();
  const [selectedProjectId, setSelectedProjectId] = useState('');
  const [documents, setDocuments] = useState([]);
  const [selectedDoc, setSelectedDoc] = useState(null);
  const [content, setContent] = useState('');
  const [title, setTitle] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [expandedIds, setExpandedIds] = useState(new Set());
  const [showNewDoc, setShowNewDoc] = useState(false);
  const [newDocTitle, setNewDocTitle] = useState('');

  useEffect(() => {
    fetchProjects();
  }, [fetchProjects]);

  useEffect(() => {
    if (projects.length > 0 && !selectedProjectId) setSelectedProjectId(projects[0].id);
  }, [projects, selectedProjectId]);

  useEffect(() => {
    if (!selectedProjectId) {
      setDocuments([]);
      setSelectedDoc(null);
      return;
    }
    setIsLoading(true);
    api
      .get(`/api/documents/tree/${selectedProjectId}`)
      .then(({ data }) => setDocuments(data.documents || []))
      .catch(() => setDocuments([]))
      .finally(() => setIsLoading(false));
  }, [selectedProjectId]);

  useEffect(() => {
    if (!selectedDoc) {
      setTitle('');
      setContent('');
      return;
    }
    setTitle(selectedDoc.title);
    setContent(selectedDoc.content || '');
  }, [selectedDoc?.id]);

  const toggleExpand = (id) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleSave = async () => {
    if (!selectedDoc || isSaving) return;
    setIsSaving(true);
    try {
      const { data } = await api.put(`/api/documents/${selectedDoc.id}`, { title, content });
      setSelectedDoc(data.document);
      toast({ title: 'Document saved' });
    } catch {
      toast({ title: 'Failed to save', variant: 'destructive' });
    } finally {
      setIsSaving(false);
    }
  };

  const handleCreateDoc = async (e) => {
    e.preventDefault();
    if (!newDocTitle.trim() || !selectedProjectId) return;
    try {
      const { data } = await api.post('/api/documents', {
        title: newDocTitle.trim(),
        projectId: selectedProjectId,
      });
      setDocuments((prev) => [...prev, data.document]);
      setNewDocTitle('');
      setShowNewDoc(false);
      setSelectedDoc(data.document);
      toast({ title: 'Document created' });
    } catch {
      toast({ title: 'Failed to create document', variant: 'destructive' });
    }
  };

  const removeFromTree = (tree, id) =>
    tree
      .filter((n) => n.id !== id)
      .map((n) => ({
        ...n,
        children: n.children ? removeFromTree(n.children, id) : [],
      }));

  const handleDeleteDoc = async () => {
    if (!selectedDoc) return;
    try {
      await api.delete(`/api/documents/${selectedDoc.id}`);
      setDocuments((prev) => removeFromTree(prev, selectedDoc.id));
      setSelectedDoc(null);
      toast({ title: 'Document deleted' });
    } catch {
      toast({ title: 'Failed to delete', variant: 'destructive' });
    }
  };

  const renderTree = (items, depth = 0) => {
    return items.map((doc) => {
      const hasChildren = doc.children?.length > 0;
      const isExpanded = expandedIds.has(doc.id);
      return (
        <div key={doc.id} className="pl-2">
          <div
            className={`flex items-center gap-2 py-1.5 px-2 rounded-lg cursor-pointer hover:bg-muted ${
              selectedDoc?.id === doc.id ? 'bg-primary/10 text-primary' : ''
            }`}
            style={{ paddingLeft: `${depth * 12 + 8}px` }}
          >
            {hasChildren ? (
              <button
                type="button"
                onClick={() => toggleExpand(doc.id)}
                className="p-0.5 hover:bg-muted rounded"
              >
                {isExpanded ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
              </button>
            ) : (
              <span className="w-4" />
            )}
            <button
              type="button"
              onClick={() => setSelectedDoc(doc)}
              className="flex-1 text-left flex items-center gap-2 min-w-0"
            >
              <FileText className="w-4 h-4 shrink-0" />
              <span className="truncate">{doc.title}</span>
            </button>
          </div>
          {hasChildren && isExpanded && renderTree(doc.children, depth + 1)}
        </div>
      );
    });
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">Documentation</h1>
          <p className="text-muted-foreground">Project wiki and docs</p>
        </div>
        <div className="flex items-center gap-2">
          <Select value={selectedProjectId} onValueChange={setSelectedProjectId}>
            <SelectTrigger className="w-[200px]">
              <SelectValue placeholder="Select project" />
            </SelectTrigger>
            <SelectContent>
              {projects.map((p) => (
                <SelectItem key={p.id} value={p.id}>
                  {p.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button onClick={() => setShowNewDoc(true)} disabled={!selectedProjectId}>
            <Plus className="w-4 h-4 mr-2" />
            New doc
          </Button>
        </div>
      </div>

      {projects.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <FolderOpen className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
            <p className="text-muted-foreground">Create a project first to add documentation.</p>
          </CardContent>
        </Card>
      ) : (
        <div className="flex gap-4 h-[calc(100vh-12rem)]">
          <Card className="w-72 shrink-0 flex flex-col min-h-0">
            <CardHeader className="py-3">
              <CardTitle className="text-sm flex items-center gap-2">
                <FileText className="w-4 h-4" />
                Pages
              </CardTitle>
            </CardHeader>
            <ScrollArea className="flex-1 px-2">
              {isLoading ? (
                <div className="flex justify-center py-8">
                  <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
                </div>
              ) : (
                <div className="pb-4">{renderTree(documents)}</div>
              )}
            </ScrollArea>
          </Card>

          <Card className="flex-1 flex flex-col min-h-0">
            {selectedDoc ? (
              <>
                <CardHeader className="flex flex-row items-center justify-between gap-4 border-b py-3">
                  <Input
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    className="text-lg font-semibold border-0 focus-visible:ring-0 px-0"
                    placeholder="Document title"
                  />
                  <div className="flex gap-2">
                    <Button variant="outline" size="sm" onClick={handleSave} disabled={isSaving}>
                      {isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4 mr-1" />}
                      Save
                    </Button>
                    <Button variant="outline" size="sm" onClick={handleDeleteDoc} className="text-destructive hover:text-destructive">
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                </CardHeader>
                <CardContent className="flex-1 pt-4 min-h-0">
                  <p className="text-xs text-muted-foreground mb-2">
                    {selectedDoc.updatedAt && formatDateTime(selectedDoc.updatedAt)}
                  </p>
                  <Textarea
                    value={content}
                    onChange={(e) => setContent(e.target.value)}
                    placeholder="Write your documentation here..."
                    className="min-h-[400px] font-mono text-sm resize-none"
                  />
                </CardContent>
              </>
            ) : (
              <div className="flex-1 flex items-center justify-center text-muted-foreground">
                <div className="text-center">
                  <FileText className="w-12 h-12 mx-auto mb-4 opacity-50" />
                  <p>Select a document or create a new one.</p>
                </div>
              </div>
            )}
          </Card>
        </div>
      )}

      <Dialog open={showNewDoc} onOpenChange={setShowNewDoc}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>New document</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreateDoc} className="space-y-4">
            <div>
              <label className="text-sm font-medium">Title</label>
              <Input
                value={newDocTitle}
                onChange={(e) => setNewDocTitle(e.target.value)}
                placeholder="Document title"
                className="mt-1"
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setShowNewDoc(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={!newDocTitle.trim()}>
                Create
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
