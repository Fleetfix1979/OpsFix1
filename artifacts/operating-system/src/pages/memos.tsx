import React, { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { 
  useListMemos, useCreateMemo, useUpdateMemo, useDeleteMemo,
  getListMemosQueryKey, getGetDashboardSummaryQueryKey
} from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Plus, Pin, Trash2, Edit } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

export default function Memos() {
  const queryClient = useQueryClient();
  const { data: memos, isLoading } = useListMemos();
  const createMemo = useCreateMemo();
  const updateMemo = useUpdateMemo();
  const deleteMemo = useDeleteMemo();

  const [open, setOpen] = useState(false);
  const [formData, setFormData] = useState({ title: "", body: "", author: "", category: "", pinned: false });
  const [editingId, setEditingId] = useState<number | null>(null);

  const handleSave = async () => {
    if (editingId) {
      await updateMemo.mutateAsync({ id: editingId, data: formData });
    } else {
      await createMemo.mutateAsync({ data: formData });
    }
    queryClient.invalidateQueries({ queryKey: getListMemosQueryKey() });
    queryClient.invalidateQueries({ queryKey: getGetDashboardSummaryQueryKey() });
    setOpen(false);
    setFormData({ title: "", body: "", author: "", category: "", pinned: false });
    setEditingId(null);
  };

  const handleTogglePin = async (id: number, currentPinned: boolean) => {
    await updateMemo.mutateAsync({ id, data: { pinned: !currentPinned } });
    queryClient.invalidateQueries({ queryKey: getListMemosQueryKey() });
    queryClient.invalidateQueries({ queryKey: getGetDashboardSummaryQueryKey() });
  };

  const handleDelete = async (id: number) => {
    await deleteMemo.mutateAsync({ id });
    queryClient.invalidateQueries({ queryKey: getListMemosQueryKey() });
    queryClient.invalidateQueries({ queryKey: getGetDashboardSummaryQueryKey() });
  };

  if (isLoading) return <div className="space-y-4"><Skeleton className="h-10 w-[200px]" /><Skeleton className="h-[400px] w-full" /></div>;

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-serif font-bold tracking-tight">Memos</h1>
          <p className="text-muted-foreground mt-2">Company updates, policies, and news.</p>
        </div>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button onClick={() => { setEditingId(null); setFormData({ title: "", body: "", author: "", category: "", pinned: false }); }}>
              <Plus className="mr-2 h-4 w-4" /> New Memo
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{editingId ? "Edit Memo" : "Create Memo"}</DialogTitle>
            </DialogHeader>
            <div className="space-y-4 pt-4">
              <Input placeholder="Title" value={formData.title} onChange={e => setFormData({...formData, title: e.target.value})} />
              <Input placeholder="Author" value={formData.author} onChange={e => setFormData({...formData, author: e.target.value})} />
              <Input placeholder="Category" value={formData.category} onChange={e => setFormData({...formData, category: e.target.value})} />
              <Textarea placeholder="Body" value={formData.body} onChange={e => setFormData({...formData, body: e.target.value})} className="h-32" />
              <div className="flex items-center gap-2">
                <input type="checkbox" checked={formData.pinned} onChange={e => setFormData({...formData, pinned: e.target.checked})} id="pinned" />
                <label htmlFor="pinned">Pinned</label>
              </div>
              <Button className="w-full" onClick={handleSave}>Save Memo</Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      <div className="space-y-4">
        {memos?.map((memo) => (
          <Card key={memo.id} className={memo.pinned ? "border-primary" : ""}>
            <CardHeader className="pb-2">
              <div className="flex justify-between items-start">
                <div>
                  <CardTitle className="flex items-center gap-2 text-xl font-serif">
                    {memo.pinned && <Pin className="h-4 w-4 text-primary" />}
                    {memo.title}
                  </CardTitle>
                  <div className="text-xs text-muted-foreground mt-2 flex gap-3">
                    <span className="bg-secondary px-2 py-0.5 rounded text-secondary-foreground font-medium">{memo.category}</span>
                    <span>By {memo.author}</span>
                    <span>{new Date(memo.createdAt).toLocaleDateString()}</span>
                  </div>
                </div>
                <div className="flex gap-2">
                  <Button variant="ghost" size="icon" onClick={() => handleTogglePin(memo.id, memo.pinned)}>
                    <Pin className={`h-4 w-4 ${memo.pinned ? "text-primary" : ""}`} />
                  </Button>
                  <Button variant="ghost" size="icon" onClick={() => { setEditingId(memo.id); setFormData(memo); setOpen(true); }}>
                    <Edit className="h-4 w-4" />
                  </Button>
                  <Button variant="ghost" size="icon" onClick={() => handleDelete(memo.id)} className="text-destructive">
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <p className="whitespace-pre-wrap mt-2">{memo.body}</p>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
