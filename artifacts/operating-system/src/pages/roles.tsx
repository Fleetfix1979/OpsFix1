import React, { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { 
  useListRoles, useCreateRole, useUpdateRole, useDeleteRole,
  useListTeamMembers,
  getListRolesQueryKey, getGetDashboardSummaryQueryKey,
  type Role
} from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Plus, Trash2, Edit, User, ChevronRight } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { RoleWheelDialog } from "@/components/RoleWheelDialog";

export default function Roles() {
  const queryClient = useQueryClient();
  const { data: roles, isLoading } = useListRoles();
  const { data: teamMembers } = useListTeamMembers();
  const createRole = useCreateRole();
  const updateRole = useUpdateRole();
  const deleteRole = useDeleteRole();

  const [open, setOpen] = useState(false);
  const [formData, setFormData] = useState({ title: "", holder: "", department: "", reportsTo: "", responsibilities: "", kpis: [{name: "", target: ""}] });
  const [editingId, setEditingId] = useState<number | null>(null);
  const [wheelRole, setWheelRole] = useState<Role | null>(null);

  const handleSave = async () => {
    const data = { 
      ...formData, 
      reportsTo: formData.reportsTo || null,
      kpis: formData.kpis.filter(k => k.name.trim() !== "") 
    };
    if (editingId) {
      await updateRole.mutateAsync({ id: editingId, data });
    } else {
      await createRole.mutateAsync({ data });
    }
    queryClient.invalidateQueries({ queryKey: getListRolesQueryKey() });
    queryClient.invalidateQueries({ queryKey: getGetDashboardSummaryQueryKey() });
    setOpen(false);
  };

  const handleDelete = async (id: number) => {
    await deleteRole.mutateAsync({ id });
    queryClient.invalidateQueries({ queryKey: getListRolesQueryKey() });
    queryClient.invalidateQueries({ queryKey: getGetDashboardSummaryQueryKey() });
  };

  if (isLoading) return <div className="space-y-4"><Skeleton className="h-10 w-[200px]" /><Skeleton className="h-[400px] w-full" /></div>;

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-serif font-bold tracking-tight">Roles & Accountability</h1>
          <p className="text-muted-foreground mt-2">Who does what, and how success is measured.</p>
        </div>
        <Dialog open={open} onOpenChange={(val) => {
          setOpen(val);
          if(!val) { setEditingId(null); setFormData({ title: "", holder: "", department: "", reportsTo: "", responsibilities: "", kpis: [{name: "", target: ""}] }); }
        }}>
          <DialogTrigger asChild>
            <Button>
              <Plus className="mr-2 h-4 w-4" /> New Role
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>{editingId ? "Edit Role" : "Create Role"}</DialogTitle>
            </DialogHeader>
            <div className="space-y-4 pt-4">
              <div className="grid grid-cols-2 gap-4">
                <Input placeholder="Role Title" value={formData.title} onChange={e => setFormData({...formData, title: e.target.value})} />
                <Input placeholder="Role Holder" list="team-member-names" value={formData.holder} onChange={e => setFormData({...formData, holder: e.target.value})} />
                <datalist id="team-member-names">
                  {teamMembers?.map((m) => (
                    <option key={m.id} value={m.name || m.email} />
                  ))}
                </datalist>
                <Input placeholder="Department" value={formData.department} onChange={e => setFormData({...formData, department: e.target.value})} />
                <Input placeholder="Reports To (optional)" value={formData.reportsTo} onChange={e => setFormData({...formData, reportsTo: e.target.value})} />
              </div>
              <Textarea placeholder="Responsibilities" value={formData.responsibilities} onChange={e => setFormData({...formData, responsibilities: e.target.value})} className="h-24" />
              
              <div className="space-y-2">
                <label className="font-medium text-sm">Key Performance Indicators (KPIs)</label>
                {formData.kpis.map((kpi, i) => (
                  <div key={i} className="flex gap-2">
                    <Input value={kpi.name} onChange={e => {
                      const newKpis = [...formData.kpis];
                      newKpis[i].name = e.target.value;
                      setFormData({...formData, kpis: newKpis});
                    }} placeholder="Metric Name" className="flex-1" />
                    <Input value={kpi.target} onChange={e => {
                      const newKpis = [...formData.kpis];
                      newKpis[i].target = e.target.value;
                      setFormData({...formData, kpis: newKpis});
                    }} placeholder="Target" className="w-1/3" />
                    <Button variant="outline" size="icon" onClick={() => setFormData({...formData, kpis: formData.kpis.filter((_, idx) => idx !== i)})}>
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                ))}
                <Button variant="outline" size="sm" onClick={() => setFormData({...formData, kpis: [...formData.kpis, {name: "", target: ""}]})}>Add KPI</Button>
              </div>
              <Button className="w-full" onClick={handleSave}>Save Role</Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {roles?.map((role) => (
          <Card
            key={role.id}
            role="button"
            tabIndex={0}
            aria-label={`Open continuous improvement wheel for ${role.title}`}
            className="cursor-pointer transition-colors hover:border-primary/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60"
            onClick={() => setWheelRole(role)}
            onKeyDown={(e) => {
              if (e.target !== e.currentTarget) return;
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                setWheelRole(role);
              }
            }}
          >
            <CardHeader className="bg-muted/30 border-b">
              <div className="flex justify-between items-start">
                <div className="flex items-center gap-4">
                  <div className="h-12 w-12 rounded-full bg-primary/10 flex items-center justify-center text-primary">
                    <User className="h-6 w-6" />
                  </div>
                  <div>
                    <CardTitle className="font-serif text-xl">{role.title}</CardTitle>
                    <div className="text-sm font-medium mt-1">{role.holder}</div>
                  </div>
                </div>
                <div className="flex gap-1">
                  <Button variant="ghost" size="icon" onClick={(e) => {
                    e.stopPropagation();
                    setEditingId(role.id);
                    setFormData({ ...role, reportsTo: role.reportsTo || "", kpis: role.kpis.length ? role.kpis : [{name: "", target: ""}] });
                    setOpen(true);
                  }}><Edit className="h-4 w-4" /></Button>
                  <Button variant="ghost" size="icon" className="text-destructive" onClick={(e) => { e.stopPropagation(); handleDelete(role.id); }}>
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            </CardHeader>
            <CardContent className="pt-6 space-y-6">
              <div className="flex flex-wrap gap-4 text-sm">
                <div><span className="text-muted-foreground block text-xs">Department</span> {role.department}</div>
                <div><span className="text-muted-foreground block text-xs">Reports To</span> {role.reportsTo || "—"}</div>
              </div>
              
              <div>
                <h4 className="font-medium mb-2 text-sm">Responsibilities</h4>
                <p className="text-sm text-muted-foreground whitespace-pre-wrap">{role.responsibilities}</p>
              </div>

              {role.kpis && role.kpis.length > 0 && (
                <div>
                  <h4 className="font-medium mb-3 text-sm">KPIs</h4>
                  <div className="grid grid-cols-2 gap-3">
                    {role.kpis.map((kpi, i) => (
                      <div key={i} className="bg-muted/50 rounded-lg p-3 border">
                        <div className="text-xs text-muted-foreground mb-1">{kpi.name}</div>
                        <div className="font-mono font-medium">{kpi.target}</div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex items-center gap-1 pt-1 text-xs font-medium text-primary">
                Open continuous improvement wheel
                <ChevronRight className="h-3.5 w-3.5" />
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {wheelRole && (
        <RoleWheelDialog
          subject={{
            groupKey: wheelRole.groupKey ?? null,
            centerTitle: wheelRole.title,
            centerSubtitle: wheelRole.holder,
            role: wheelRole,
          }}
          onClose={() => setWheelRole(null)}
        />
      )}
    </div>
  );
}
