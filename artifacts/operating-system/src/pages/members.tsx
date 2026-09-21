import React from "react";
import {
  useGetMe,
  useListTeamMembers,
  useListInvitations,
  useCreateInvitation,
  useDeleteInvitation,
  useResendInvitation,
  useUpdateMemberRole,
  useUpdateMemberGroup,
  useRemoveMember,
  getListInvitationsQueryKey,
  getListTeamMembersQueryKey,
  InvitationInputRole,
  InvitationInputGroupKey,
  MemberRoleInputRole,
} from "@workspace/api-client-react";
import { getGroup, ROLE_GROUPS } from "@/lib/roleGroups";
import { useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { Mail, RefreshCw, Trash2, UserPlus, Users } from "lucide-react";
import EmailOnboardingPanel from "@/components/EmailOnboardingPanel";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

function initials(name: string, email: string) {
  const base = (name || email || "?").trim();
  const parts = base.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return base.slice(0, 2).toUpperCase();
}

function roleLabel(role: string) {
  return role.charAt(0).toUpperCase() + role.slice(1);
}

export default function Members() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const meQuery = useGetMe();
  const membersQuery = useListTeamMembers();
  const isOwner = meQuery.data?.role === "owner";

  const invitationsQuery = useListInvitations({
    query: { enabled: isOwner, queryKey: getListInvitationsQueryKey() },
  });

  const [email, setEmail] = React.useState("");
  const [groupKey, setGroupKey] = React.useState<InvitationInputGroupKey>(null);
  const [role, setRole] = React.useState<InvitationInputRole>(
    InvitationInputRole.member,
  );
  const [memberToRemove, setMemberToRemove] = React.useState<
    NonNullable<typeof membersQuery.data>[number] | null
  >(null);

  const invalidateInvitations = () =>
    queryClient.invalidateQueries({ queryKey: getListInvitationsQueryKey() });

  const createInvitation = useCreateInvitation({
    mutation: {
      onSuccess: (invitation) => {
        setEmail("");
        setRole(InvitationInputRole.member);
        setGroupKey(null);
        invalidateInvitations();
        const emailStatus = invitation.emailStatus.toLowerCase();
        const statusDescription =
          emailStatus === "sent"
            ? "The invitation email was accepted for delivery."
            : emailStatus === "simulated"
              ? "Development mode: the invitation was saved but no email was sent."
              : "The invitation was saved, but the email could not be sent. You can resend it below.";
        toast({
          title: "Invitation created",
          description: statusDescription,
        });
      },
      onError: () => {
        toast({
          title: "Could not send invitation",
          description: "Check the email address and try again.",
          variant: "destructive",
        });
      },
    },
  });

  const deleteInvitation = useDeleteInvitation({
    mutation: {
      onSuccess: () => {
        invalidateInvitations();
        toast({ title: "Invitation revoked" });
      },
    },
  });

  const resendInvitation = useResendInvitation({
    mutation: {
      onSuccess: (invitation) => {
        invalidateInvitations();
        toast({
          title:
            invitation.emailStatus === "failed"
              ? "Invitation still not sent"
              : "Invitation resent",
          description:
            invitation.emailStatus === "failed"
              ? "The invitation remains active. Try resending again later."
              : "The invitation email was accepted for delivery.",
          variant:
            invitation.emailStatus === "failed" ? "destructive" : "default",
        });
      },
      onError: () => {
        toast({
          title: "Could not resend invitation",
          description: "Please try again.",
          variant: "destructive",
        });
      },
    },
  });

  const updateMemberRole = useUpdateMemberRole({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({
          queryKey: getListTeamMembersQueryKey(),
        });
        toast({ title: "Role updated" });
      },
      onError: (error) => {
        const isLastOwner = (error as { status?: number })?.status === 409;
        toast({
          title: "Could not update role",
          description: isLastOwner
            ? "An organization must always have at least one owner."
            : "Something went wrong. Please try again.",
          variant: "destructive",
        });
      },
    },
  });

  const updateMemberGroup = useUpdateMemberGroup({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({
          queryKey: getListTeamMembersQueryKey(),
        });
        toast({ title: "Team group updated" });
      },
      onError: () => {
        toast({
          title: "Could not update team group",
          description: "Something went wrong. Please try again.",
          variant: "destructive",
        });
      },
    },
  });

  const removeMember = useRemoveMember({
    mutation: {
      onSuccess: () => {
        setMemberToRemove(null);
        queryClient.invalidateQueries({
          queryKey: getListTeamMembersQueryKey(),
        });
        invalidateInvitations();
        toast({ title: "Access removed" });
      },
      onError: (error) => {
        const status = (error as { status?: number })?.status;
        toast({
          title: "Could not remove access",
          description:
            status === 409
              ? "An organization must always have at least one owner."
              : status === 400
                ? "You cannot remove yourself."
                : "Something went wrong. Please try again.",
          variant: "destructive",
        });
      },
    },
  });

  const handleInvite = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = email.trim();
    if (!trimmed) return;
    createInvitation.mutate({ data: { email: trimmed, role, groupKey } });
  };

  const members = membersQuery.data ?? [];
  const invitations = invitationsQuery.data ?? [];

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-serif font-bold text-3xl tracking-tight flex items-center gap-3">
          <Users className="h-7 w-7 text-primary" />
          Team
        </h1>
        <p className="text-muted-foreground mt-1">
          People with access to{" "}
          {meQuery.data?.organization.name ?? "your workspace"}.
        </p>
      </div>

      {isOwner && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <UserPlus className="h-5 w-5 text-primary" />
              Invite a teammate
            </CardTitle>
          </CardHeader>
          <CardContent>
            <form
              onSubmit={handleInvite}
              className="flex flex-col sm:flex-row gap-3 sm:items-end"
            >
              <div className="flex-1">
                <label className="text-sm font-medium mb-1.5 block">
                  Email
                </label>
                <Input
                  type="email"
                  required
                  placeholder="teammate@company.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>
              <div className="w-full sm:w-40">
                <label className="text-sm font-medium mb-1.5 block">Role</label>
                <Select
                  value={role}
                  onValueChange={(v) => setRole(v as InvitationInputRole)}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={InvitationInputRole.member}>
                      Member
                    </SelectItem>
                    <SelectItem value={InvitationInputRole.owner}>
                      Owner
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="w-full sm:w-44">
                <label className="text-sm font-medium mb-1.5 block">
                  Team group
                </label>
                <Select
                  value={groupKey ?? "none"}
                  onValueChange={(value) =>
                    setGroupKey(
                      value === "none"
                        ? null
                        : (value as InvitationInputGroupKey),
                    )
                  }
                >
                  <SelectTrigger>
                    <SelectValue placeholder="No team group" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">No team group</SelectItem>
                    {ROLE_GROUPS.map((group) => (
                      <SelectItem key={group.key} value={group.key}>
                        {group.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <Button type="submit" disabled={createInvitation.isPending}>
                {createInvitation.isPending ? "Sending..." : "Send invite"}
              </Button>
            </form>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Members</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {membersQuery.isLoading ? (
            <div className="p-6 text-sm text-muted-foreground">Loading...</div>
          ) : members.length === 0 ? (
            <div className="p-6 text-sm text-muted-foreground">
              No members yet.
            </div>
          ) : (
            <ul className="divide-y">
              {members.map((m) => (
                <li
                  key={m.id}
                  className="flex flex-wrap items-center gap-4 px-6 py-4"
                >
                  <div className="h-10 w-10 rounded-full bg-primary/10 text-primary flex items-center justify-center font-semibold text-sm shrink-0">
                    {initials(m.name, m.email)}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="font-medium truncate">
                      {m.name || m.email}
                      {m.isSelf && (
                        <span className="text-muted-foreground font-normal">
                          {" "}
                          (you)
                        </span>
                      )}
                    </div>
                    <div className="text-sm text-muted-foreground truncate">
                      {m.email}
                    </div>
                  </div>
                  {isOwner ? (
                    <Select
                      value={m.groupKey ?? "none"}
                      onValueChange={(v) =>
                        updateMemberGroup.mutate({
                          userId: m.userId,
                          data: {
                            groupKey:
                              v === "none"
                                ? null
                                : (v as
                                    | "leadership"
                                    | "management"
                                    | "sales"
                                    | "technicians"),
                          },
                        })
                      }
                      disabled={updateMemberGroup.isPending}
                    >
                      <SelectTrigger className="w-36 shrink-0">
                        <SelectValue placeholder="No team group" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">No team group</SelectItem>
                        {ROLE_GROUPS.map((g) => (
                          <SelectItem key={g.key} value={g.key}>
                            {g.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  ) : m.groupKey ? (
                    <Badge
                      className="text-white border-transparent shrink-0"
                      style={{
                        backgroundColor: getGroup(m.groupKey)?.color,
                      }}
                    >
                      {getGroup(m.groupKey)?.label ?? m.groupKey}
                    </Badge>
                  ) : null}
                  {isOwner ? (
                    <Select
                      value={m.role}
                      onValueChange={(v) =>
                        updateMemberRole.mutate({
                          userId: m.userId,
                          data: { role: v as MemberRoleInputRole },
                        })
                      }
                      disabled={updateMemberRole.isPending}
                    >
                      <SelectTrigger className="w-32 shrink-0">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value={MemberRoleInputRole.member}>
                          Member
                        </SelectItem>
                        <SelectItem value={MemberRoleInputRole.owner}>
                          Owner
                        </SelectItem>
                      </SelectContent>
                    </Select>
                  ) : (
                    <Badge
                      variant={m.role === "owner" ? "default" : "secondary"}
                    >
                      {roleLabel(m.role)}
                    </Badge>
                  )}
                  {isOwner && !m.isSelf && (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="text-destructive hover:text-destructive shrink-0"
                      disabled={removeMember.isPending}
                      onClick={() => setMemberToRemove(m)}
                    >
                      Remove access
                    </Button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      {isOwner && invitations.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <Mail className="h-5 w-5 text-primary" />
              Invitations
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <ul className="divide-y">
              {invitations.map((inv) => (
                <li key={inv.id} className="flex items-center gap-4 px-6 py-4">
                  <div className="min-w-0 flex-1">
                    <div className="font-medium truncate">{inv.email}</div>
                    <div className="text-sm text-muted-foreground">
                      Invited as {roleLabel(inv.role)}
                    </div>
                    <div className="flex items-center gap-2 mt-1">
                      <Badge
                        variant={
                          inv.status === "pending"
                            ? "secondary"
                            : inv.status === "expired"
                              ? "destructive"
                              : "outline"
                        }
                        data-testid={`status-invitation-${inv.id}`}
                      >
                        {roleLabel(inv.status)}
                      </Badge>
                      <span
                        className="text-xs text-muted-foreground"
                        data-testid={`text-invitation-expiration-${inv.id}`}
                      >
                        {inv.status === "pending"
                          ? `Expires ${new Date(inv.expiresAt).toLocaleDateString()}`
                          : `Expired ${new Date(inv.expiresAt).toLocaleDateString()}`}
                      </span>
                    </div>
                    <div className="text-xs text-muted-foreground mt-1">
                      Email:{" "}
                      {inv.emailStatus === "sent" ? "sent" : inv.emailStatus}
                    </div>
                  </div>
                  {inv.status !== "revoked" && (
                    <>
                      <Button
                        variant="outline"
                        size="sm"
                        data-testid={`button-resend-invitation-${inv.id}`}
                        disabled={resendInvitation.isPending}
                        onClick={() => resendInvitation.mutate({ id: inv.id })}
                      >
                        <RefreshCw className="h-4 w-4 mr-1.5" />
                        {inv.status === "expired" ? "Renew & resend" : "Resend"}
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        data-testid={`button-revoke-invitation-${inv.id}`}
                        className="text-destructive hover:text-destructive"
                        disabled={deleteInvitation.isPending}
                        onClick={() => deleteInvitation.mutate({ id: inv.id })}
                      >
                        <Trash2 className="h-4 w-4 mr-1.5" />
                        Revoke
                      </Button>
                    </>
                  )}
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}

      {isOwner && <EmailOnboardingPanel isOwner={isOwner} />}

      <AlertDialog
        open={memberToRemove !== null}
        onOpenChange={(open) => {
          if (!open && !removeMember.isPending) setMemberToRemove(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remove access?</AlertDialogTitle>
            <AlertDialogDescription>
              {memberToRemove
                ? `${memberToRemove.name || memberToRemove.email} will lose access to this organization immediately. Their historical records and identity will be kept.`
                : "This person will lose access to the organization immediately."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={removeMember.isPending}>
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              disabled={removeMember.isPending || memberToRemove === null}
              onClick={() => {
                if (memberToRemove) {
                  removeMember.mutate({ userId: memberToRemove.userId });
                }
              }}
            >
              {removeMember.isPending ? "Removing..." : "Remove access"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
