import React, { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { 
  useListMeetings, useCreateMeeting, useUpdateMeeting, useDeleteMeeting,
  getListMeetingsQueryKey, getGetDashboardSummaryQueryKey
} from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Plus, Trash2, Edit, Calendar } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

export default function Meetings() {
  const queryClient = useQueryClient();
  const { data: meetings, isLoading } = useListMeetings();
  const createMeeting = useCreateMeeting();
  const updateMeeting = useUpdateMeeting();
  const deleteMeeting = useDeleteMeeting();

  const [open, setOpen] = useState(false);
  const [formData, setFormData] = useState({ title: "", cadence: "weekly", agenda: "", owner: "", nextDate: "" });
  const [editingId, setEditingId] = useState<number | null>(null);

  const handleSave = async () => {
    const data = { ...formData, nextDate: formData.nextDate || null };
    if (editingId) {
      await updateMeeting.mutateAsync({ id: editingId, data });
    } else {
      await createMeeting.mutateAsync({ data });
    }
    queryClient.invalidateQueries({ queryKey: getListMeetingsQueryKey() });
    queryClient.invalidateQueries({ queryKey: getGetDashboardSummaryQueryKey() });
    setOpen(false);
  };

  const handleDelete = async (id: number) => {
    await deleteMeeting.mutateAsync({ id });
    queryClient.invalidateQueries({ queryKey: getListMeetingsQueryKey() });
    queryClient.invalidateQueries({ queryKey: getGetDashboardSummaryQueryKey() });
  };

  if (isLoading) return <div className="space-y-4"><Skeleton className="h-10 w-[200px]" /><Skeleton className="h-[400px] w-full" /></div>;

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-serif font-bold tracking-tight">Meeting Rhythm</h1>
          <p className="text-muted-foreground mt-2">Manage your recurring operational meetings.</p>
        </div>
        <Dialog open={open} onOpenChange={(val) => {
          setOpen(val);
          if(!val) { setEditingId(null); setFormData({ title: "", cadence: "weekly", agenda: "", owner: "", nextDate: "" }); }
        }}>
          <DialogTrigger asChild>
            <Button>
              <Plus className="mr-2 h-4 w-4" /> New Meeting
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{editingId ? "Edit Meeting" : "Create Meeting"}</DialogTitle>
            </DialogHeader>
            <div className="space-y-4 pt-4">
              <Input placeholder="Title" value={formData.title} onChange={e => setFormData({...formData, title: e.target.value})} />
              <div className="grid grid-cols-2 gap-4">
                <select className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm" value={formData.cadence} onChange={e => setFormData({...formData, cadence: e.target.value})}>
                  <option value="daily">Daily</option>
                  <option value="weekly">Weekly</option>
                  <option value="monthly">Monthly</option>
                  <option value="quarterly">Quarterly</option>
                </select>
                <Input placeholder="Owner" value={formData.owner} onChange={e => setFormData({...formData, owner: e.target.value})} />
              </div>
              <Input type="date" placeholder="Next Date" value={formData.nextDate ? formData.nextDate.split('T')[0] : ''} onChange={e => setFormData({...formData, nextDate: e.target.value ? new Date(e.target.value).toISOString() : ""})} />
              <Textarea placeholder="Agenda Items" value={formData.agenda} onChange={e => setFormData({...formData, agenda: e.target.value})} className="h-32" />
              <Button className="w-full" onClick={handleSave}>Save Meeting</Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {meetings?.map((meeting) => (
          <Card key={meeting.id}>
            <CardHeader className="pb-3 border-b">
              <div className="flex justify-between items-start">
                <CardTitle className="font-serif text-lg flex items-center gap-2">
                  <Calendar className="h-4 w-4 text-primary" /> {meeting.title}
                </CardTitle>
                <div className="flex gap-1">
                  <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => {
                    setEditingId(meeting.id);
                    setFormData({ ...meeting, nextDate: meeting.nextDate || "" });
                    setOpen(true);
                  }}><Edit className="h-4 w-4" /></Button>
                  <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive" onClick={() => handleDelete(meeting.id)}>
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            </CardHeader>
            <CardContent className="pt-4 space-y-4">
              <div className="flex gap-3 text-sm">
                <span className="bg-primary/10 text-primary px-2 py-0.5 rounded font-medium capitalize">{meeting.cadence}</span>
                <span className="text-muted-foreground">Owner: {meeting.owner}</span>
                {meeting.nextDate && <span className="text-muted-foreground">Next: {new Date(meeting.nextDate).toLocaleDateString()}</span>}
              </div>
              <div>
                <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">Standard Agenda</h4>
                <p className="text-sm whitespace-pre-wrap">{meeting.agenda}</p>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
