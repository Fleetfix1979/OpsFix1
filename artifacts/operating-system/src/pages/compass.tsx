import React, { useState, useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { 
  useGetCompanyProfile, useUpdateCompanyProfile, useGetMe, useRequestUploadUrl, 
  useListValues, useCreateValue, useUpdateValue, useDeleteValue,
  useListGoals, useCreateGoal, useUpdateGoal, useDeleteGoal,
  getGetCompanyProfileQueryKey, getListValuesQueryKey, getListGoalsQueryKey,
  getGetDashboardSummaryQueryKey
} from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Plus, Trash2, Edit, Save } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Slider } from "@/components/ui/slider";
import { ROLE_GROUPS } from "@/lib/roleGroups";
import { Link } from "wouter";
import { ImagePlus, Loader2 } from "lucide-react";

function CompanyProfileSection() {
  const queryClient = useQueryClient();
  const { data: profile, isLoading } = useGetCompanyProfile();
  const { data: me } = useGetMe();
  const canEdit = me?.role === "owner" || me?.role === "admin";
  const updateProfile = useUpdateCompanyProfile();
  const requestUpload = useRequestUploadUrl();
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [logoError, setLogoError] = useState<string | null>(null);

  // Company name/logo editing lives in Compass (Direction #2, item 4) —
  // moved here from the old Command Center wheel hub.
  const handlePickLogo = async (file: File) => {
    if (!profile) return;
    setLogoError(null);
    setUploadingLogo(true);
    try {
      const { uploadUrl, objectPath } = await requestUpload.mutateAsync();
      const putRes = await fetch(uploadUrl, {
        method: "PUT",
        body: file,
        headers: { "Content-Type": file.type || "application/octet-stream" },
      });
      if (!putRes.ok) throw new Error("upload failed");
      await updateProfile.mutateAsync({
        data: { ...profile, logoUrl: `/api/storage${objectPath}` },
      });
      await queryClient.invalidateQueries({
        queryKey: getGetCompanyProfileQueryKey(),
      });
    } catch {
      setLogoError("Could not upload logo. Please try again.");
    } finally {
      setUploadingLogo(false);
    }
  };
  
  const [editing, setEditing] = useState(false);
  const [formData, setFormData] = useState({ name: "", mission: "", vision: "", targetMarket: "" });

  useEffect(() => {
    if (profile && !editing) {
      setFormData(profile);
    }
  }, [profile, editing]);

  const handleSave = async () => {
    await updateProfile.mutateAsync({ data: formData });
    queryClient.invalidateQueries({ queryKey: getGetCompanyProfileQueryKey() });
    setEditing(false);
  };

  if (isLoading) return <Skeleton className="h-48 w-full" />;

  return (
    <Card>
      <CardHeader className="flex flex-row justify-between items-center pb-2">
        <CardTitle className="font-serif">Company Profile</CardTitle>
        {canEdit ? (
          <Button variant="ghost" size="icon" onClick={() => editing ? handleSave() : setEditing(true)}>
            {editing ? <Save className="h-4 w-4" /> : <Edit className="h-4 w-4" />}
          </Button>
        ) : null}
      </CardHeader>
      <CardContent className="space-y-4">
        <div>
          <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-1 block">Company Logo</label>
          {profile?.logoUrl ? (
            <img src={profile.logoUrl} alt={`${profile?.name || "Company"} logo`} className="max-h-16 object-contain" />
          ) : (
            <div className="text-sm text-muted-foreground">No logo yet.</div>
          )}
          {canEdit ? (
            <label className="mt-2 inline-flex cursor-pointer items-center gap-1 rounded-md border px-2.5 py-1 text-xs font-medium hover:bg-muted">
              {uploadingLogo ? <Loader2 className="h-3 w-3 animate-spin" /> : <ImagePlus className="h-3 w-3" />}
              {profile?.logoUrl ? "Change logo" : "Add logo"}
              <input
                type="file"
                accept="image/*"
                className="hidden"
                disabled={uploadingLogo}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) handlePickLogo(file);
                  e.target.value = "";
                }}
              />
            </label>
          ) : null}
          {logoError ? <p className="mt-1 text-sm text-destructive">{logoError}</p> : null}
        </div>
        {editing ? (
          <>
            <div>
              <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-1 block">Company Name</label>
              <Input value={formData.name} onChange={e => setFormData({...formData, name: e.target.value})} />
            </div>
            <div>
              <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-1 block">Mission</label>
              <Textarea value={formData.mission} onChange={e => setFormData({...formData, mission: e.target.value})} />
            </div>
            <div>
              <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-1 block">Vision</label>
              <Textarea value={formData.vision} onChange={e => setFormData({...formData, vision: e.target.value})} />
            </div>
            <div>
              <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-1 block">Target Market</label>
              <Input value={formData.targetMarket} onChange={e => setFormData({...formData, targetMarket: e.target.value})} />
            </div>
          </>
        ) : (
          <>
            <div>
              <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Company Name</div>
              <div className="text-lg font-medium">{profile?.name}</div>
            </div>
            <div>
              <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Mission</div>
              <div className="text-sm">{profile?.mission}</div>
            </div>
            <div>
              <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Vision</div>
              <div className="text-sm">{profile?.vision}</div>
            </div>
            <div>
              <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Target Market</div>
              <div className="text-sm">{profile?.targetMarket}</div>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}

function CoreValuesSection() {
  const queryClient = useQueryClient();
  const { data: values, isLoading } = useListValues();
  const createValue = useCreateValue();
  const updateValue = useUpdateValue();
  const deleteValue = useDeleteValue();

  const [open, setOpen] = useState(false);
  const [formData, setFormData] = useState({ title: "", description: "" });
  const [editingId, setEditingId] = useState<number | null>(null);

  const handleSave = async () => {
    if (editingId) {
      await updateValue.mutateAsync({ id: editingId, data: formData });
    } else {
      await createValue.mutateAsync({ data: formData });
    }
    queryClient.invalidateQueries({ queryKey: getListValuesQueryKey() });
    setOpen(false);
  };

  const handleDelete = async (id: number) => {
    await deleteValue.mutateAsync({ id });
    queryClient.invalidateQueries({ queryKey: getListValuesQueryKey() });
  };

  if (isLoading) return <Skeleton className="h-48 w-full" />;

  return (
    <Card>
      <CardHeader className="flex flex-row justify-between items-center pb-2">
        <CardTitle className="font-serif">Core Values</CardTitle>
        <Dialog open={open} onOpenChange={(val) => {
          setOpen(val);
          if(!val) { setEditingId(null); setFormData({ title: "", description: "" }); }
        }}>
          <DialogTrigger asChild>
            <Button variant="ghost" size="icon"><Plus className="h-4 w-4" /></Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{editingId ? "Edit Value" : "Add Core Value"}</DialogTitle>
            </DialogHeader>
            <div className="space-y-4 pt-4">
              <Input placeholder="Title" value={formData.title} onChange={e => setFormData({...formData, title: e.target.value})} />
              <Textarea placeholder="Description" value={formData.description} onChange={e => setFormData({...formData, description: e.target.value})} />
              <Button className="w-full" onClick={handleSave}>Save Value</Button>
            </div>
          </DialogContent>
        </Dialog>
      </CardHeader>
      <CardContent className="space-y-4">
        {values?.map(value => (
          <div key={value.id} className="group flex justify-between items-start p-3 bg-muted/30 rounded-md border">
            <div>
              <div className="font-semibold">{value.title}</div>
              <div className="text-sm text-muted-foreground">{value.description}</div>
            </div>
            <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
              <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => {
                setEditingId(value.id);
                setFormData({ title: value.title, description: value.description });
                setOpen(true);
              }}><Edit className="h-3 w-3" /></Button>
              <Button variant="ghost" size="icon" className="h-6 w-6 text-destructive" onClick={() => handleDelete(value.id)}>
                <Trash2 className="h-3 w-3" />
              </Button>
            </div>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}

function StrategicGoalsSection() {
  const queryClient = useQueryClient();
  const { data: goals, isLoading } = useListGoals();
  const createGoal = useCreateGoal();
  const updateGoal = useUpdateGoal();
  const deleteGoal = useDeleteGoal();

  const [open, setOpen] = useState(false);
  const [formData, setFormData] = useState({ title: "", description: "", horizon: "1-year", progress: 0, groupKey: null as string | null });
  const [editingId, setEditingId] = useState<number | null>(null);

  const handleSave = async () => {
    if (editingId) {
      await updateGoal.mutateAsync({ id: editingId, data: formData });
    } else {
      await createGoal.mutateAsync({ data: formData });
    }
    queryClient.invalidateQueries({ queryKey: getListGoalsQueryKey() });
    queryClient.invalidateQueries({ queryKey: getGetDashboardSummaryQueryKey() });
    setOpen(false);
  };

  const handleProgressChange = async (id: number, newProgress: number) => {
    await updateGoal.mutateAsync({ id, data: { progress: newProgress } });
    queryClient.invalidateQueries({ queryKey: getListGoalsQueryKey() });
  };

  const handleDelete = async (id: number) => {
    await deleteGoal.mutateAsync({ id });
    queryClient.invalidateQueries({ queryKey: getListGoalsQueryKey() });
    queryClient.invalidateQueries({ queryKey: getGetDashboardSummaryQueryKey() });
  };

  if (isLoading) return <Skeleton className="h-96 w-full" />;

  const horizons = ["1-year", "3-year", "10-year"];

  return (
    <Card className="md:col-span-2">
      <CardHeader className="flex flex-row justify-between items-center border-b pb-4">
        <CardTitle className="font-serif">Strategic Goals</CardTitle>
        <Dialog open={open} onOpenChange={(val) => {
          setOpen(val);
          if(!val) { setEditingId(null); setFormData({ title: "", description: "", horizon: "1-year", progress: 0, groupKey: null }); }
        }}>
          <DialogTrigger asChild>
            <Button size="sm"><Plus className="mr-2 h-4 w-4" /> Add Goal</Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{editingId ? "Edit Goal" : "Add Goal"}</DialogTitle>
            </DialogHeader>
            <div className="space-y-4 pt-4">
              <Input placeholder="Title" value={formData.title} onChange={e => setFormData({...formData, title: e.target.value})} />
              <select className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm" value={formData.horizon} onChange={e => setFormData({...formData, horizon: e.target.value})}>
                <option value="1-year">1-year</option>
                <option value="3-year">3-year</option>
                <option value="10-year">10-year</option>
              </select>
              <div>
                <label className="text-sm font-medium mb-2 block">Team</label>
                <select className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm" value={formData.groupKey ?? ""} onChange={e => setFormData({...formData, groupKey: e.target.value || null})}>
                  <option value="">Company-wide (all teams)</option>
                  {ROLE_GROUPS.map(g => (
                    <option key={g.key} value={g.key}>{g.label}</option>
                  ))}
                </select>
              </div>
              <Textarea placeholder="Description" value={formData.description} onChange={e => setFormData({...formData, description: e.target.value})} />
              <div>
                <label className="text-sm font-medium mb-2 block">Progress ({formData.progress}%)</label>
                <Slider 
                  value={[formData.progress]} 
                  min={0} max={100} step={5}
                  onValueChange={(val) => setFormData({...formData, progress: val[0]})}
                />
              </div>
              <Button className="w-full" onClick={handleSave}>Save Goal</Button>
            </div>
          </DialogContent>
        </Dialog>
      </CardHeader>
      <CardContent className="pt-6">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {horizons.map(horizon => (
            <div key={horizon} className="space-y-4">
              <h3 className="font-semibold uppercase tracking-wider text-sm text-muted-foreground bg-muted/50 p-2 rounded text-center">
                {horizon}
              </h3>
              <div className="space-y-3">
                {goals?.filter(g => g.horizon === horizon).map(goal => (
                  <div key={goal.id} className="p-4 border rounded-md shadow-sm relative group">
                    <div className="flex justify-between items-start mb-2">
                      <div className="font-medium pr-8">{goal.title}</div>
                      <div className="absolute top-2 right-2 flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                        <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => {
                          setEditingId(goal.id);
                          setFormData(goal);
                          setOpen(true);
                        }}><Edit className="h-3 w-3" /></Button>
                        <Button variant="ghost" size="icon" className="h-6 w-6 text-destructive" onClick={() => handleDelete(goal.id)}>
                          <Trash2 className="h-3 w-3" />
                        </Button>
                      </div>
                    </div>
                    <div className="text-sm text-muted-foreground mb-4 line-clamp-3">{goal.description}</div>
                    <div className="space-y-1">
                      <div className="flex justify-between text-xs">
                        <span>Progress</span>
                        <span className="font-mono">{goal.progress}%</span>
                      </div>
                      <Slider 
                        value={[goal.progress]} 
                        min={0} max={100} step={5}
                        onValueChange={(val) => handleProgressChange(goal.id, val[0])}
                        className="my-2"
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

export default function Compass() {
  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-serif font-bold tracking-tight">Compass</h1>
          <p className="text-muted-foreground mt-2">
            Vision, values, and goals — one record per position, below the Basics on each position page.
          </p>
          <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm font-medium">
            {ROLE_GROUPS.map((g) => (
              <Link key={g.key} href={`/flow/${g.positionId}#compass`}>
                <a className="text-primary underline">{g.label} Compass</a>
              </Link>
            ))}
          </p>
        </div>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-start">
        <CompanyProfileSection />
        <CoreValuesSection />
        <StrategicGoalsSection />
      </div>
    </div>
  );
}
