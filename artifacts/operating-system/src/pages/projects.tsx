import React, { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Link } from "wouter";
import { 
  useListProjects, useCreateProject, useUpdateProject, useDeleteProject,
  getListProjectsQueryKey, getGetDashboardSummaryQueryKey
} from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Plus, Trash2, Edit, FolderKanban } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

export default function Projects() {
  const queryClient = useQueryClient();
  const { data: projects, isLoading } = useListProjects();
  const createProject = useCreateProject();
  const updateProject = useUpdateProject();
  const deleteProject = useDeleteProject();

  const [open, setOpen] = useState(false);
  const [formData, setFormData] = useState({ name: "", description: "", status: "planning", owner: "", dueDate: "" });
  const [editingId, setEditingId] = useState<number | null>(null);

  const handleSave = async () => {
    const data = { ...formData, dueDate: formData.dueDate || null };
    if (editingId) {
      await updateProject.mutateAsync({ id: editingId, data });
    } else {
      await createProject.mutateAsync({ data });
    }
    queryClient.invalidateQueries({ queryKey: getListProjectsQueryKey() });
    queryClient.invalidateQueries({ queryKey: getGetDashboardSummaryQueryKey() });
    setOpen(false);
  };

  const handleDelete = async (id: number, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    await deleteProject.mutateAsync({ id });
    queryClient.invalidateQueries({ queryKey: getListProjectsQueryKey() });
    queryClient.invalidateQueries({ queryKey: getGetDashboardSummaryQueryKey() });
  };

  if (isLoading) return <div className="space-y-4"><Skeleton className="h-10 w-[200px]" /><Skeleton className="h-[400px] w-full" /></div>;

  const statuses = ["planning", "active", "blocked", "done"];

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-serif font-bold tracking-tight">Projects</h1>
          <p className="text-muted-foreground mt-2">Track workflows and initiatives.</p>
        </div>
        <Dialog open={open} onOpenChange={(val) => {
          setOpen(val);
          if(!val) { setEditingId(null); setFormData({ name: "", description: "", status: "planning", owner: "", dueDate: "" }); }
        }}>
          <DialogTrigger asChild>
            <Button>
              <Plus className="mr-2 h-4 w-4" /> New Project
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{editingId ? "Edit Project" : "Create Project"}</DialogTitle>
            </DialogHeader>
            <div className="space-y-4 pt-4">
              <Input placeholder="Project Name" value={formData.name} onChange={e => setFormData({...formData, name: e.target.value})} />
              <div className="grid grid-cols-2 gap-4">
                <select className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm" value={formData.status} onChange={e => setFormData({...formData, status: e.target.value})}>
                  <option value="planning">Planning</option>
                  <option value="active">Active</option>
                  <option value="blocked">Blocked</option>
                  <option value="done">Done</option>
                </select>
                <Input placeholder="Owner" value={formData.owner} onChange={e => setFormData({...formData, owner: e.target.value})} />
              </div>
              <Input type="date" placeholder="Due Date" value={formData.dueDate ? formData.dueDate.split('T')[0] : ''} onChange={e => setFormData({...formData, dueDate: e.target.value ? new Date(e.target.value).toISOString() : ""})} />
              <Textarea placeholder="Description" value={formData.description} onChange={e => setFormData({...formData, description: e.target.value})} className="h-24" />
              <Button className="w-full" onClick={handleSave}>Save Project</Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        {statuses.map(status => (
          <div key={status} className="space-y-4">
            <h3 className="font-semibold uppercase tracking-wider text-sm text-muted-foreground flex items-center justify-between">
              {status}
              <span className="bg-muted px-2 py-0.5 rounded text-xs">
                {projects?.filter(p => p.status === status).length || 0}
              </span>
            </h3>
            <div className="space-y-3">
              {projects?.filter(p => p.status === status).map(project => (
                <Link key={project.id} href={`/projects/${project.id}`} className="block">
                  <Card className="hover:border-primary/50 transition-colors">
                    <CardContent className="p-4 space-y-3">
                      <div className="flex justify-between items-start">
                        <div className="font-medium font-serif leading-tight">{project.name}</div>
                        <div className="flex gap-1" onClick={e => e.preventDefault()}>
                          <Button variant="ghost" size="icon" className="h-6 w-6" onClick={(e) => {
                            e.stopPropagation();
                            setEditingId(project.id);
                            setFormData({ ...project, dueDate: project.dueDate || "" });
                            setOpen(true);
                          }}><Edit className="h-3 w-3" /></Button>
                          <Button variant="ghost" size="icon" className="h-6 w-6 text-destructive" onClick={(e) => handleDelete(project.id, e)}><Trash2 className="h-3 w-3" /></Button>
                        </div>
                      </div>
                      <div className="flex justify-between items-end text-xs text-muted-foreground">
                        <div>
                          <div>{project.owner}</div>
                          {project.dueDate && <div>Due {new Date(project.dueDate).toLocaleDateString()}</div>}
                        </div>
                        <div className="font-mono bg-primary/10 text-primary px-1.5 py-0.5 rounded">
                          {project.doneCount}/{project.taskCount}
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                </Link>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
