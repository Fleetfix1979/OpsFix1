import React, { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { 
  useListPlaybooks, useCreatePlaybook, useUpdatePlaybook, useDeletePlaybook,
  getListPlaybooksQueryKey, getGetDashboardSummaryQueryKey
} from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Plus, Trash2, Edit, BookOpen, Video } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { VideoEmbed } from "@/components/VideoEmbed";
import { Textarea } from "@/components/ui/textarea";

export default function Playbooks() {
  const queryClient = useQueryClient();
  const { data: playbooks, isLoading } = useListPlaybooks();
  const createPlaybook = useCreatePlaybook();
  const updatePlaybook = useUpdatePlaybook();
  const deletePlaybook = useDeletePlaybook();

  const [open, setOpen] = useState(false);
  const [formData, setFormData] = useState({ title: "", category: "", description: "", steps: [""], owner: "", videoUrl: "" });
  const [editingId, setEditingId] = useState<number | null>(null);

  const [selectedPlaybook, setSelectedPlaybook] = useState<any | null>(null);

  const handleSave = async () => {
    const data = { ...formData, steps: formData.steps.filter(s => s.trim() !== ""), videoUrl: formData.videoUrl || null };
    if (editingId) {
      await updatePlaybook.mutateAsync({ id: editingId, data });
    } else {
      await createPlaybook.mutateAsync({ data });
    }
    queryClient.invalidateQueries({ queryKey: getListPlaybooksQueryKey() });
    queryClient.invalidateQueries({ queryKey: getGetDashboardSummaryQueryKey() });
    setOpen(false);
  };

  const handleDelete = async (id: number) => {
    await deletePlaybook.mutateAsync({ id });
    queryClient.invalidateQueries({ queryKey: getListPlaybooksQueryKey() });
    queryClient.invalidateQueries({ queryKey: getGetDashboardSummaryQueryKey() });
  };

  if (isLoading) return <div className="space-y-4"><Skeleton className="h-10 w-[200px]" /><Skeleton className="h-[400px] w-full" /></div>;

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-serif font-bold tracking-tight">Playbooks</h1>
          <p className="text-muted-foreground mt-2">Standard operating procedures and guides.</p>
        </div>
        <Dialog open={open} onOpenChange={(val) => {
          setOpen(val);
          if(!val) { setEditingId(null); setFormData({ title: "", category: "", description: "", steps: [""], owner: "", videoUrl: "" }); }
        }}>
          <DialogTrigger asChild>
            <Button>
              <Plus className="mr-2 h-4 w-4" /> New Playbook
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>{editingId ? "Edit Playbook" : "Create Playbook"}</DialogTitle>
            </DialogHeader>
            <div className="space-y-4 pt-4">
              <Input placeholder="Title" value={formData.title} onChange={e => setFormData({...formData, title: e.target.value})} />
              <div className="grid grid-cols-2 gap-4">
                <Input placeholder="Category" value={formData.category} onChange={e => setFormData({...formData, category: e.target.value})} />
                <Input placeholder="Owner" value={formData.owner} onChange={e => setFormData({...formData, owner: e.target.value})} />
              </div>
              <Textarea placeholder="Description" value={formData.description} onChange={e => setFormData({...formData, description: e.target.value})} />
              <Input placeholder="Video URL (optional)" value={formData.videoUrl} onChange={e => setFormData({...formData, videoUrl: e.target.value})} />
              
              <div className="space-y-2">
                <label className="font-medium text-sm">Steps</label>
                {formData.steps.map((step, i) => (
                  <div key={i} className="flex gap-2">
                    <Input value={step} onChange={e => {
                      const newSteps = [...formData.steps];
                      newSteps[i] = e.target.value;
                      setFormData({...formData, steps: newSteps});
                    }} placeholder={`Step ${i+1}`} />
                    <Button variant="outline" size="icon" onClick={() => setFormData({...formData, steps: formData.steps.filter((_, idx) => idx !== i)})}>
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                ))}
                <Button variant="outline" size="sm" onClick={() => setFormData({...formData, steps: [...formData.steps, ""]})}>Add Step</Button>
              </div>
              <Button className="w-full" onClick={handleSave}>Save Playbook</Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {playbooks?.map((pb) => (
          <Card key={pb.id} className="cursor-pointer hover:border-primary/50 transition-colors" onClick={() => setSelectedPlaybook(pb)}>
            <CardHeader>
              <div className="flex justify-between items-start">
                <CardTitle className="font-serif text-lg">{pb.title}</CardTitle>
                <div className="flex gap-1" onClick={e => e.stopPropagation()}>
                  <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => {
                    setEditingId(pb.id);
                    setFormData({ ...pb, videoUrl: pb.videoUrl || "", steps: pb.steps.length ? pb.steps : [""] });
                    setOpen(true);
                  }}><Edit className="h-3 w-3" /></Button>
                  <Button variant="ghost" size="icon" className="h-6 w-6 text-destructive" onClick={() => handleDelete(pb.id)}>
                    <Trash2 className="h-3 w-3" />
                  </Button>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-muted-foreground line-clamp-2 mb-4">{pb.description}</p>
              <div className="flex flex-wrap gap-2 text-xs">
                <span className="bg-secondary px-2 py-1 rounded text-secondary-foreground">{pb.category}</span>
                <span className="bg-muted px-2 py-1 rounded">{pb.steps.length} Steps</span>
                <span className="bg-muted px-2 py-1 rounded">Owner: {pb.owner}</span>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <Dialog open={!!selectedPlaybook} onOpenChange={(val) => !val && setSelectedPlaybook(null)}>
        <DialogContent className="max-w-3xl">
          <DialogHeader>
            <DialogTitle className="text-2xl font-serif">{selectedPlaybook?.title}</DialogTitle>
          </DialogHeader>
          <div className="py-4 space-y-6">
            <div className="flex gap-2">
              <span className="bg-secondary px-2 py-1 rounded text-xs text-secondary-foreground">{selectedPlaybook?.category}</span>
              <span className="bg-muted px-2 py-1 rounded text-xs">Owner: {selectedPlaybook?.owner}</span>
            </div>
            <p className="text-muted-foreground">{selectedPlaybook?.description}</p>
            
            {selectedPlaybook?.videoUrl && (
              <div className="space-y-2">
                <div className="flex items-center gap-2 text-sm font-medium">
                  <Video className="h-4 w-4" /> Video Guide
                </div>
                <VideoEmbed url={selectedPlaybook.videoUrl} title={selectedPlaybook.title} />
              </div>
            )}

            <div className="space-y-3 mt-6">
              <h3 className="font-medium text-lg flex items-center gap-2"><BookOpen className="h-5 w-5" /> Procedures</h3>
              {selectedPlaybook?.steps.map((step: string, i: number) => (
                <div key={i} className="flex gap-4 p-3 border rounded-lg bg-card">
                  <div className="h-6 w-6 shrink-0 bg-primary/10 text-primary rounded-full flex items-center justify-center font-mono text-sm font-bold">{i+1}</div>
                  <div className="pt-0.5">{step}</div>
                </div>
              ))}
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
