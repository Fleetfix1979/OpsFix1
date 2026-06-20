import React, { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useParams, Link, useLocation } from "wouter";
import { 
  useGetProject, useCreateTask, useUpdateTask, useDeleteTask,
  useUpdateProject, useDeleteProject,
  getGetProjectQueryKey, getGetDashboardSummaryQueryKey, getListProjectsQueryKey
} from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Plus, Trash2, ArrowLeft, CheckCircle2, Circle, Edit } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger
} from "@/components/ui/alert-dialog";

export default function ProjectDetail() {
  const { id } = useParams();
  const projectId = parseInt(id || "0", 10);
  const queryClient = useQueryClient();
  const [, navigate] = useLocation();
  const { data: project, isLoading } = useGetProject(projectId);
  const createTask = useCreateTask();
  const updateTask = useUpdateTask();
  const deleteTask = useDeleteTask();
  const updateProject = useUpdateProject();
  const deleteProject = useDeleteProject();

  const [newTaskTitle, setNewTaskTitle] = useState("");
  const [editOpen, setEditOpen] = useState(false);
  const [formData, setFormData] = useState({ name: "", description: "", status: "planning", owner: "", dueDate: "" });

  const invalidateProjectViews = () => {
    queryClient.invalidateQueries({ queryKey: getGetProjectQueryKey(projectId) });
    queryClient.invalidateQueries({ queryKey: getListProjectsQueryKey() });
    queryClient.invalidateQueries({ queryKey: getGetDashboardSummaryQueryKey() });
  };

  const handleAddTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTaskTitle.trim()) return;
    await createTask.mutateAsync({ id: projectId, data: { title: newTaskTitle } });
    setNewTaskTitle("");
    invalidateProjectViews();
  };

  const handleToggleTask = async (taskId: number, done: boolean) => {
    await updateTask.mutateAsync({ id: taskId, data: { done: !done } });
    invalidateProjectViews();
  };

  const handleDeleteTask = async (taskId: number) => {
    await deleteTask.mutateAsync({ id: taskId });
    invalidateProjectViews();
  };

  const handleSaveProject = async () => {
    await updateProject.mutateAsync({ id: projectId, data: { ...formData, dueDate: formData.dueDate || null } });
    invalidateProjectViews();
    setEditOpen(false);
  };

  const handleDeleteProject = async () => {
    await deleteProject.mutateAsync({ id: projectId });
    queryClient.invalidateQueries({ queryKey: getListProjectsQueryKey() });
    queryClient.invalidateQueries({ queryKey: getGetDashboardSummaryQueryKey() });
    navigate("/projects");
  };

  if (isLoading) return <div className="space-y-4"><Skeleton className="h-10 w-[200px]" /><Skeleton className="h-[400px] w-full" /></div>;
  if (!project) return <div>Project not found</div>;

  const progress = project.tasks.length > 0 
    ? Math.round((project.tasks.filter(t => t.done).length / project.tasks.length) * 100) 
    : 0;

  return (
    <div className="space-y-6 max-w-4xl mx-auto animate-in fade-in slide-in-from-bottom-4 duration-500">
      <Link href="/projects" className="text-muted-foreground hover:text-foreground inline-flex items-center text-sm transition-colors">
        <ArrowLeft className="h-4 w-4 mr-1" /> Back to Projects
      </Link>

      <div className="flex justify-between items-start gap-4">
        <div>
          <div className="flex items-center gap-3 mb-2">
            <span className="bg-primary/10 text-primary px-2 py-0.5 rounded text-xs font-medium uppercase tracking-wider">{project.status}</span>
            <span className="text-muted-foreground text-sm">Owner: {project.owner}</span>
            {project.dueDate && <span className="text-muted-foreground text-sm">Due: {new Date(project.dueDate).toLocaleDateString()}</span>}
          </div>
          <h1 className="text-4xl font-serif font-bold tracking-tight">{project.name}</h1>
          <p className="text-lg text-muted-foreground mt-2">{project.description}</p>
        </div>
        <div className="flex gap-2 shrink-0">
          <Button variant="outline" size="sm" onClick={() => {
            setFormData({ name: project.name, description: project.description, status: project.status, owner: project.owner, dueDate: project.dueDate || "" });
            setEditOpen(true);
          }}><Edit className="h-4 w-4 mr-2" /> Edit</Button>
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button variant="outline" size="sm" className="text-destructive"><Trash2 className="h-4 w-4 mr-2" /> Delete</Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Delete this project?</AlertDialogTitle>
                <AlertDialogDescription>This will permanently remove "{project.name}" and all of its tasks. This action cannot be undone.</AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction onClick={handleDeleteProject} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">Delete</AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>
      </div>

      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Project</DialogTitle>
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
            <Input type="date" value={formData.dueDate ? formData.dueDate.split('T')[0] : ''} onChange={e => setFormData({...formData, dueDate: e.target.value ? new Date(e.target.value).toISOString() : ""})} />
            <Textarea placeholder="Description" value={formData.description} onChange={e => setFormData({...formData, description: e.target.value})} className="h-24" />
            <Button className="w-full" onClick={handleSaveProject}>Save Project</Button>
          </div>
        </DialogContent>
      </Dialog>

      <div className="bg-muted/30 rounded-lg p-6 border space-y-4">
        <div className="flex justify-between text-sm font-medium">
          <span>Project Progress</span>
          <span className="font-mono">{progress}%</span>
        </div>
        <div className="h-2 w-full bg-secondary rounded-full overflow-hidden">
          <div className="h-full bg-primary transition-all duration-500 ease-out" style={{ width: `${progress}%` }} />
        </div>
      </div>

      <Card>
        <CardHeader className="border-b bg-muted/10">
          <CardTitle className="font-serif">Task Checklist</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <div className="divide-y">
            {project.tasks.map(task => (
              <div key={task.id} className="p-4 flex items-center justify-between hover:bg-muted/30 transition-colors group">
                <div className="flex items-center gap-3">
                  <button onClick={() => handleToggleTask(task.id, task.done)} className="text-muted-foreground hover:text-primary transition-colors focus:outline-none">
                    {task.done ? <CheckCircle2 className="h-6 w-6 text-primary" /> : <Circle className="h-6 w-6" />}
                  </button>
                  <span className={`text-lg transition-all ${task.done ? "text-muted-foreground line-through" : ""}`}>
                    {task.title}
                  </span>
                </div>
                <Button variant="ghost" size="icon" onClick={() => handleDeleteTask(task.id)} className="opacity-0 group-hover:opacity-100 transition-opacity text-destructive">
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            ))}
          </div>
          <div className="p-4 bg-muted/10 border-t">
            <form onSubmit={handleAddTask} className="flex gap-2">
              <Input 
                value={newTaskTitle} 
                onChange={e => setNewTaskTitle(e.target.value)} 
                placeholder="Add a new task..." 
                className="flex-1 bg-background"
              />
              <Button type="submit"><Plus className="h-4 w-4 mr-2" /> Add</Button>
            </form>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
