import { useState } from "react";
import { PlatformEmailData, PlatformTip, useUpdatePlatformSettings, useCreateTip, useUpdateTip, useDeleteTip } from "@/hooks/use-platform-email";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Plus, GripVertical, AlertTriangle, ArrowUp, ArrowDown, Edit2, Trash2, Loader2, CheckCircle2 } from "lucide-react";
import { EmailPreview } from "./EmailPreview";

const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const HOURS = Array.from({ length: 24 }, (_, i) => i);
const TIMEZONES = ["America/New_York", "America/Chicago", "America/Denver", "America/Phoenix", "America/Los_Angeles", "UTC"];

export function WeeklyTipsTab({ data }: { data: PlatformEmailData }) {
  const updateSettings = useUpdatePlatformSettings();
  const createTip = useCreateTip();
  const updateTip = useUpdateTip();
  const deleteTip = useDeleteTip();

  const [confirmEnableOpen, setConfirmEnableOpen] = useState(false);
  const [tipDialogOpen, setTipDialogOpen] = useState(false);
  const [editingTip, setEditingTip] = useState<PlatformTip | null>(null);

  // Tip form state
  const [tipSubject, setTipSubject] = useState("");
  const [tipBody, setTipBody] = useState("");
  const [tipEnabled, setTipEnabled] = useState(true);

  const { settings, tips } = data;

  const handleToggleWeekly = (checked: boolean) => {
    if (checked) {
      setConfirmEnableOpen(true);
    } else {
      updateSettings.mutate({ weeklyEnabled: false });
    }
  };

  const confirmEnable = () => {
    updateSettings.mutate({ weeklyEnabled: true }, {
      onSuccess: () => setConfirmEnableOpen(false),
    });
  };

  const handleScheduleChange = (key: keyof typeof settings, value: any) => {
    updateSettings.mutate({ [key]: value });
  };

  const openCreateTip = () => {
    setEditingTip(null);
    setTipSubject("");
    setTipBody("");
    setTipEnabled(true);
    setTipDialogOpen(true);
  };

  const openEditTip = (tip: PlatformTip) => {
    setEditingTip(tip);
    setTipSubject(tip.subject);
    setTipBody(tip.body);
    setTipEnabled(tip.enabled);
    setTipDialogOpen(true);
  };

  const saveTip = () => {
    if (editingTip) {
      updateTip.mutate({ id: editingTip.id, subject: tipSubject, body: tipBody, enabled: tipEnabled }, {
        onSuccess: () => setTipDialogOpen(false),
      });
    } else {
      const maxSort = tips.length > 0 ? Math.max(...tips.map(t => t.sortOrder)) : 0;
      createTip.mutate({ subject: tipSubject, body: tipBody, enabled: tipEnabled, sortOrder: maxSort + 1 }, {
        onSuccess: () => setTipDialogOpen(false),
      });
    }
  };

  const moveTip = (tip: PlatformTip, direction: 'up' | 'down') => {
    const idx = tips.findIndex(t => t.id === tip.id);
    if (direction === 'up' && idx > 0) {
      const prev = tips[idx - 1];
      updateTip.mutate({ id: tip.id, sortOrder: prev.sortOrder });
      updateTip.mutate({ id: prev.id, sortOrder: tip.sortOrder });
    } else if (direction === 'down' && idx < tips.length - 1) {
      const next = tips[idx + 1];
      updateTip.mutate({ id: tip.id, sortOrder: next.sortOrder });
      updateTip.mutate({ id: next.id, sortOrder: tip.sortOrder });
    }
  };

  const sortedTips = [...tips].sort((a, b) => a.sortOrder - b.sortOrder);

  return (
    <div className="space-y-6">
      {/* Settings Panel */}
      <div className="rounded-xl border bg-card shadow-sm overflow-hidden">
        <div className="border-b p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h3 className="font-semibold text-lg">Weekly Delivery</h3>
            <p className="text-sm text-muted-foreground">Automatically send active tips one-by-one each week.</p>
          </div>
          <div className="flex items-center gap-3">
            <span className={`text-sm font-medium ${settings.weeklyEnabled ? "text-green-600 dark:text-green-400" : "text-muted-foreground"}`}>
              {settings.weeklyEnabled ? "Active" : "Paused"}
            </span>
            <Switch
              checked={settings.weeklyEnabled}
              onCheckedChange={handleToggleWeekly}
              disabled={updateSettings.isPending}
            />
          </div>
        </div>

        {settings.deliveryProblem && (
          <div className="bg-red-50 dark:bg-red-900/10 p-4 border-b border-red-100 dark:border-red-900/20 flex items-start gap-3">
            <AlertTriangle className="h-5 w-5 text-red-600 dark:text-red-500 shrink-0 mt-0.5" />
            <div>
              <h4 className="text-sm font-semibold text-red-800 dark:text-red-400">Delivery Issue</h4>
              <p className="text-sm text-red-700 dark:text-red-300 mt-1">{settings.deliveryProblem}</p>
            </div>
          </div>
        )}

        <div className="p-6 bg-muted/20">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="space-y-2">
              <Label>Weekday</Label>
              <Select
                value={settings.weekday.toString()}
                onValueChange={(val) => handleScheduleChange("weekday", parseInt(val))}
                disabled={settings.weeklyEnabled || updateSettings.isPending}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {DAYS.map((day, i) => (
                    <SelectItem key={i} value={i.toString()}>{day}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            
            <div className="space-y-2">
              <Label>Hour (24h)</Label>
              <Select
                value={settings.hour.toString()}
                onValueChange={(val) => handleScheduleChange("hour", parseInt(val))}
                disabled={settings.weeklyEnabled || updateSettings.isPending}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {HOURS.map((hour) => (
                    <SelectItem key={hour} value={hour.toString()}>
                      {hour.toString().padStart(2, '0')}:00
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>Timezone</Label>
              <Select
                value={settings.timeZone}
                onValueChange={(val) => handleScheduleChange("timeZone", val)}
                disabled={settings.weeklyEnabled || updateSettings.isPending}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {TIMEZONES.map((tz) => (
                    <SelectItem key={tz} value={tz}>{tz.replace('_', ' ')}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          {settings.weeklyEnabled && (
            <p className="mt-4 text-xs text-muted-foreground">
              Pause delivery to edit the schedule.
            </p>
          )}
        </div>
      </div>

      {/* Tips List */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="font-semibold text-lg">Tips Queue</h3>
          <Button onClick={openCreateTip} size="sm">
            <Plus className="h-4 w-4 mr-2" />
            Add Tip
          </Button>
        </div>

        {tips.length === 0 ? (
          <div className="rounded-xl border border-dashed p-12 text-center text-muted-foreground bg-muted/10">
            No tips added yet. Create one to start the queue.
          </div>
        ) : (
          <div className="space-y-3">
            {sortedTips.map((tip, index) => (
              <div key={tip.id} className={`flex items-center gap-4 p-4 rounded-xl border bg-card shadow-sm transition-colors ${!tip.enabled ? 'opacity-60 bg-muted/30' : ''}`}>
                <div className="flex flex-col gap-1 shrink-0 text-muted-foreground">
                  <button 
                    disabled={index === 0 || updateTip.isPending} 
                    onClick={() => moveTip(tip, 'up')}
                    className="hover:text-foreground disabled:opacity-30 p-1"
                  >
                    <ArrowUp className="h-4 w-4" />
                  </button>
                  <button 
                    disabled={index === sortedTips.length - 1 || updateTip.isPending} 
                    onClick={() => moveTip(tip, 'down')}
                    className="hover:text-foreground disabled:opacity-30 p-1"
                  >
                    <ArrowDown className="h-4 w-4" />
                  </button>
                </div>
                
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <h4 className="font-semibold truncate">{tip.subject}</h4>
                    {!tip.enabled && (
                      <span className="text-[10px] font-medium uppercase tracking-wider bg-muted text-muted-foreground px-2 py-0.5 rounded-full">
                        Draft
                      </span>
                    )}
                  </div>
                  <p className="text-sm text-muted-foreground truncate">{tip.body}</p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <Switch
                    checked={tip.enabled}
                    onCheckedChange={(checked) => updateTip.mutate({ id: tip.id, enabled: checked })}
                    disabled={updateTip.isPending}
                    aria-label="Toggle tip enabled"
                  />
                  <div className="w-px h-6 bg-border mx-2" />
                  <Button variant="ghost" size="icon" onClick={() => openEditTip(tip)}>
                    <Edit2 className="h-4 w-4" />
                  </Button>
                  <Button variant="ghost" size="icon" className="text-destructive hover:text-destructive hover:bg-destructive/10" onClick={() => {
                    if (window.confirm("Delete this tip?")) deleteTip.mutate(tip.id);
                  }}>
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Confirm Enable Dialog */}
      <Dialog open={confirmEnableOpen} onOpenChange={setConfirmEnableOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-amber-500" />
              Enable Weekly Tips
            </DialogTitle>
            <DialogDescription>
              You are about to activate automated weekly tips for <strong>all users across all organizations</strong>. 
              The next enabled tip in the queue will be sent at {HOURS[settings.hour]}:00 {DAYS[settings.weekday]} ({settings.timeZone}).
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmEnableOpen(false)}>Cancel</Button>
            <Button onClick={confirmEnable} disabled={updateSettings.isPending}>
              {updateSettings.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Yes, enable delivery
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Create/Edit Tip Dialog */}
      <Dialog open={tipDialogOpen} onOpenChange={setTipDialogOpen}>
        <DialogContent className="max-w-4xl flex flex-col h-[85vh]">
          <DialogHeader className="shrink-0">
            <DialogTitle>{editingTip ? "Edit Tip" : "Create Tip"}</DialogTitle>
          </DialogHeader>
          
          <div className="flex-1 min-h-0 grid grid-cols-1 md:grid-cols-2 gap-6 py-4 overflow-hidden">
            {/* Editor */}
            <div className="flex flex-col gap-4 overflow-y-auto pr-2">
              <div className="space-y-2">
                <Label>Subject</Label>
                <Input value={tipSubject} onChange={e => setTipSubject(e.target.value)} placeholder="e.g. Master your workflow with keyboard shortcuts" />
              </div>
              <div className="space-y-2 flex-1 flex flex-col">
                <Label>Body (HTML/Markdown-ish)</Label>
                <Textarea 
                  value={tipBody} 
                  onChange={e => setTipBody(e.target.value)} 
                  className="flex-1 font-mono text-sm resize-none"
                  placeholder="<p>Did you know...</p>"
                />
              </div>
              <div className="flex items-center justify-between border rounded-lg p-4 bg-muted/30 mt-auto">
                <div className="space-y-0.5">
                  <Label>Ready for delivery</Label>
                  <p className="text-xs text-muted-foreground">If disabled, this tip will be skipped in the queue.</p>
                </div>
                <Switch checked={tipEnabled} onCheckedChange={setTipEnabled} />
              </div>
            </div>

            {/* Preview */}
            <div className="overflow-hidden flex flex-col">
              <Label className="mb-2 shrink-0">Live Preview</Label>
              <div className="flex-1 min-h-0 border rounded-lg overflow-hidden">
                <EmailPreview subject={tipSubject} body={tipBody} />
              </div>
            </div>
          </div>

          <DialogFooter className="shrink-0 pt-4 border-t mt-auto">
            <Button variant="outline" onClick={() => setTipDialogOpen(false)}>Cancel</Button>
            <Button onClick={saveTip} disabled={!tipSubject.trim() || !tipBody.trim() || createTip.isPending || updateTip.isPending}>
              {(createTip.isPending || updateTip.isPending) && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Save Tip
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
