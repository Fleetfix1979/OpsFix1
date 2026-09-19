import { useState } from "react";
import { PlatformEmailData, PlatformAnnouncement, useCreateAnnouncement, useUpdateAnnouncement, useDeleteAnnouncement, useScheduleAnnouncement, useCancelAnnouncement } from "@/hooks/use-platform-email";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Plus, Edit2, Trash2, CalendarClock, Ban, Loader2, Send, Clock, AlertTriangle, Users } from "lucide-react";
import { EmailPreview } from "./EmailPreview";
import { format } from "date-fns";

export function AnnouncementsTab({ data }: { data: PlatformEmailData }) {
  const createAnnounce = useCreateAnnouncement();
  const updateAnnounce = useUpdateAnnouncement();
  const deleteAnnounce = useDeleteAnnouncement();
  const scheduleAnnounce = useScheduleAnnouncement();
  const cancelAnnounce = useCancelAnnouncement();

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingAnnounce, setEditingAnnounce] = useState<PlatformAnnouncement | null>(null);
  
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");

  const [scheduleDialogOpen, setScheduleDialogOpen] = useState(false);
  const [schedulingAnnounce, setSchedulingAnnounce] = useState<PlatformAnnouncement | null>(null);
  const [scheduleDate, setScheduleDate] = useState("");
  const [scheduleTime, setScheduleTime] = useState("");

  const { announcements, counts, audienceCount } = data;

  const openCreate = () => {
    setEditingAnnounce(null);
    setSubject("");
    setBody("");
    setDialogOpen(true);
  };

  const openEdit = (ann: PlatformAnnouncement) => {
    setEditingAnnounce(ann);
    setSubject(ann.subject);
    setBody(ann.body);
    setDialogOpen(true);
  };

  const saveAnnounce = () => {
    if (editingAnnounce) {
      updateAnnounce.mutate({ id: editingAnnounce.id, subject, body }, {
        onSuccess: () => setDialogOpen(false),
      });
    } else {
      createAnnounce.mutate({ subject, body }, {
        onSuccess: () => setDialogOpen(false),
      });
    }
  };

  const openSchedule = (ann: PlatformAnnouncement) => {
    setSchedulingAnnounce(ann);
    setScheduleDate("");
    setScheduleTime("");
    setScheduleDialogOpen(true);
  };

  const confirmSchedule = (sendNow: boolean) => {
    if (!schedulingAnnounce) return;
    let isoString: string | null = null;
    
    if (!sendNow) {
      if (!scheduleDate || !scheduleTime) return;
      // create naive ISO in local time for simplicity, real app would use date lib with TZ
      const d = new Date(`${scheduleDate}T${scheduleTime}`);
      if (isNaN(d.getTime())) return;
      isoString = d.toISOString();
    }
    
    scheduleAnnounce.mutate({ id: schedulingAnnounce.id, scheduledAt: isoString }, {
      onSuccess: () => setScheduleDialogOpen(false),
    });
  };

  const StatusBadge = ({ status }: { status: PlatformAnnouncement['status'] }) => {
    switch (status) {
      case 'draft': return <span className="px-2.5 py-0.5 rounded-full text-[10px] font-medium uppercase tracking-wider bg-muted text-muted-foreground">Draft</span>;
      case 'scheduled': return <span className="px-2.5 py-0.5 rounded-full text-[10px] font-medium uppercase tracking-wider bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400">Scheduled</span>;
      case 'sent': return <span className="px-2.5 py-0.5 rounded-full text-[10px] font-medium uppercase tracking-wider bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400">Sent</span>;
      case 'cancelled': return <span className="px-2.5 py-0.5 rounded-full text-[10px] font-medium uppercase tracking-wider bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400">Cancelled</span>;
    }
  };

  return (
    <div className="space-y-6">
      {/* Stats Header */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
        <div className="bg-card border rounded-xl p-4 shadow-sm text-center">
          <div className="text-2xl font-bold font-serif">{counts.scheduled}</div>
          <div className="text-xs text-muted-foreground uppercase tracking-wider mt-1">Scheduled</div>
        </div>
        <div className="bg-card border rounded-xl p-4 shadow-sm text-center">
          <div className="text-2xl font-bold font-serif">{counts.sent}</div>
          <div className="text-xs text-muted-foreground uppercase tracking-wider mt-1">Sent</div>
        </div>
        <div className="bg-card border rounded-xl p-4 shadow-sm text-center">
          <div className="text-2xl font-bold font-serif">{counts.failed}</div>
          <div className="text-xs text-muted-foreground uppercase tracking-wider mt-1">Failed</div>
        </div>
        <div className="bg-card border rounded-xl p-4 shadow-sm text-center">
          <div className="text-2xl font-bold font-serif">{counts.cancelPending}</div>
          <div className="text-xs text-muted-foreground uppercase tracking-wider mt-1">Cancel Pending</div>
        </div>
        <div className="bg-primary/5 border border-primary/20 rounded-xl p-4 shadow-sm text-center flex flex-col justify-center items-center">
          <div className="flex items-center gap-2 text-primary">
            <Users className="h-5 w-5" />
            <div className="text-2xl font-bold font-serif">{audienceCount.toLocaleString()}</div>
          </div>
          <div className="text-xs text-primary/70 uppercase tracking-wider mt-1 font-medium">Total Audience</div>
        </div>
      </div>

      {/* List */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="font-semibold text-lg">Broadcasts</h3>
          <Button onClick={openCreate} size="sm">
            <Plus className="h-4 w-4 mr-2" />
            New Announcement
          </Button>
        </div>

        {announcements.length === 0 ? (
          <div className="rounded-xl border border-dashed p-12 text-center text-muted-foreground bg-muted/10">
            No announcements yet.
          </div>
        ) : (
          <div className="space-y-3">
            {announcements.map(ann => (
              <div key={ann.id} className="flex flex-col sm:flex-row sm:items-center gap-4 p-5 rounded-xl border bg-card shadow-sm transition-colors">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-3 mb-1">
                    <StatusBadge status={ann.status} />
                    <h4 className="font-semibold truncate">{ann.subject}</h4>
                  </div>
                  <div className="text-xs text-muted-foreground mt-2 flex items-center gap-4">
                    <span>Created: {format(new Date(ann.createdAt), 'MMM d, yyyy')}</span>
                    {ann.scheduledAt && (
                      <span className="flex items-center gap-1">
                        <Clock className="h-3 w-3" />
                        Scheduled for: {format(new Date(ann.scheduledAt), 'MMM d, yyyy h:mm a')}
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {ann.status === 'draft' && (
                    <>
                      <Button variant="outline" size="sm" onClick={() => openSchedule(ann)}>
                        <CalendarClock className="h-4 w-4 mr-2" />
                        Schedule
                      </Button>
                      <div className="w-px h-6 bg-border mx-1" />
                      <Button variant="ghost" size="icon" onClick={() => openEdit(ann)}>
                        <Edit2 className="h-4 w-4" />
                      </Button>
                      <Button variant="ghost" size="icon" className="text-destructive hover:text-destructive hover:bg-destructive/10" onClick={() => {
                        if (window.confirm("Delete this draft?")) deleteAnnounce.mutate(ann.id);
                      }}>
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </>
                  )}
                  {ann.status === 'scheduled' && (
                    <Button variant="destructive" size="sm" onClick={() => {
                      if (window.confirm("Cancel this broadcast?")) cancelAnnounce.mutate(ann.id);
                    }} disabled={cancelAnnounce.isPending}>
                      <Ban className="h-4 w-4 mr-2" />
                      Cancel Broadcast
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Editor Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-4xl flex flex-col h-[85vh]">
          <DialogHeader className="shrink-0">
            <DialogTitle>{editingAnnounce ? "Edit Draft" : "New Announcement"}</DialogTitle>
          </DialogHeader>
          
          <div className="flex-1 min-h-0 grid grid-cols-1 md:grid-cols-2 gap-6 py-4 overflow-hidden">
            <div className="flex flex-col gap-4 overflow-y-auto pr-2">
              <div className="space-y-2">
                <Label>Subject</Label>
                <Input value={subject} onChange={e => setSubject(e.target.value)} placeholder="e.g. Major platform update..." />
              </div>
              <div className="space-y-2 flex-1 flex flex-col">
                <Label>Body (HTML/Markdown-ish)</Label>
                <Textarea 
                  value={body} 
                  onChange={e => setBody(e.target.value)} 
                  className="flex-1 font-mono text-sm resize-none"
                  placeholder="<p>We are excited to announce...</p>"
                />
              </div>
            </div>

            <div className="overflow-hidden flex flex-col">
              <Label className="mb-2 shrink-0">Live Preview</Label>
              <div className="flex-1 min-h-0 border rounded-lg overflow-hidden">
                <EmailPreview subject={subject} body={body} />
              </div>
            </div>
          </div>

          <DialogFooter className="shrink-0 pt-4 border-t mt-auto">
            <Button variant="outline" onClick={() => setDialogOpen(false)}>Close</Button>
            <Button onClick={saveAnnounce} disabled={!subject.trim() || !body.trim() || createAnnounce.isPending || updateAnnounce.isPending}>
              {(createAnnounce.isPending || updateAnnounce.isPending) && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Save Draft
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Schedule Dialog */}
      <Dialog open={scheduleDialogOpen} onOpenChange={setScheduleDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Send className="h-5 w-5 text-primary" />
              Schedule Broadcast
            </DialogTitle>
            <DialogDescription>
              This announcement will be sent to <strong>{audienceCount.toLocaleString()} users</strong>.
            </DialogDescription>
          </DialogHeader>
          
          <div className="py-6 space-y-6">
            <div className="bg-muted/30 p-4 rounded-lg border">
              <h4 className="font-medium text-sm mb-1 line-clamp-1">{schedulingAnnounce?.subject}</h4>
              <p className="text-xs text-muted-foreground uppercase tracking-wider">Confirm subject before sending</p>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Date</Label>
                <Input type="date" value={scheduleDate} onChange={e => setScheduleDate(e.target.value)} min={new Date().toISOString().split('T')[0]} />
              </div>
              <div className="space-y-2">
                <Label>Time (Local)</Label>
                <Input type="time" value={scheduleTime} onChange={e => setScheduleTime(e.target.value)} />
              </div>
            </div>
          </div>

          <DialogFooter className="flex-col sm:justify-between sm:flex-row gap-3">
            <Button variant="outline" onClick={() => setScheduleDialogOpen(false)}>Cancel</Button>
            <div className="flex gap-2">
              <Button 
                variant="secondary" 
                onClick={() => confirmSchedule(false)} 
                disabled={!scheduleDate || !scheduleTime || scheduleAnnounce.isPending}
              >
                {scheduleAnnounce.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Schedule Later
              </Button>
              <Button 
                onClick={() => confirmSchedule(true)} 
                disabled={scheduleAnnounce.isPending}
              >
                {scheduleAnnounce.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Send Now
              </Button>
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
