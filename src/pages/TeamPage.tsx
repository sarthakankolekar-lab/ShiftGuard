import React, { useState } from "react";
import { AlertCircle, Check, Copy, MailPlus, XCircle } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useData } from "@/context/DataContext";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { RoleBadge } from "@/components/shared/StatusBadge";
import type { ShiftName, UserRole } from "@/types";

export function TeamPage() {
  const { user } = useAuth();
  const {
    users,
    invitations,
    createInvitation,
    revokeInvitation,
    updateUserStatus,
  } = useData();

  const [inviteOpen, setInviteOpen] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<UserRole>("operator");
  const [department, setDepartment] = useState("");
  const [shift, setShift] = useState<ShiftName>("Shift A (06:00–14:00)");
  const [error, setError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setError(null);
    try {
      await createInvitation({
        name,
        email,
        role,
        department: department || "Factory Floor",
        shift,
        invitedByName: user.name,
      });
      setName("");
      setEmail("");
      setDepartment("");
      setRole("operator");
      setInviteOpen(false);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not create invitation."
      );
    }
  };

  const copyToken = (id: string, token: string) => {
    void navigator.clipboard.writeText(token);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1800);
  };

  const copyInviteLink = (id: string, token: string) => {
    const url = `${window.location.origin}/accept-invite?token=${encodeURIComponent(token)}`;
    void navigator.clipboard.writeText(url);
    setCopiedId(`link-${id}`);
    setTimeout(() => setCopiedId(null), 1800);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <p className="text-sm text-[#64748B]">
          Invitation-only workspace access. Supervisors assign roles before users can register.
        </p>

        <Dialog open={inviteOpen} onOpenChange={setInviteOpen}>
          <DialogTrigger asChild>
            <Button>
              <MailPlus className="h-4 w-4" />
              Invite Team Member
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>Invite Factory Personnel</DialogTitle>
              <DialogDescription>
                Generate an invitation code with a locked role for this plant workspace.
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={handleInvite} className="space-y-4">
              {error && (
                <div className="flex items-start gap-2 rounded-lg border border-[#FECACA] bg-[#FEF2F2] p-3 text-xs text-[#B91C1C]">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              <div className="space-y-1.5">
                <Label htmlFor="inv-name">Full Name *</Label>
                <Input
                  id="inv-name"
                  placeholder="e.g. Karthik Rao"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="inv-email">Work Email *</Label>
                <Input
                  id="inv-email"
                  type="email"
                  placeholder="name@company.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label>Assigned Role *</Label>
                  <Select
                    value={role}
                    onValueChange={(v) => setRole(v as UserRole)}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="operator">Operator</SelectItem>
                      <SelectItem value="technician">Maintenance Tech</SelectItem>
                      <SelectItem value="supervisor">Supervisor</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label>Shift</Label>
                  <Select
                    value={shift}
                    onValueChange={(v) => setShift(v as ShiftName)}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Shift A (06:00–14:00)">Shift A</SelectItem>
                      <SelectItem value="Shift B (14:00–22:00)">Shift B</SelectItem>
                      <SelectItem value="Shift C (22:00–06:00)">Shift C</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="inv-dept">Department / Line</Label>
                <Input
                  id="inv-dept"
                  placeholder="e.g. Mechanical & Hydraulics"
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                />
              </div>

              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setInviteOpen(false)}
                >
                  Cancel
                </Button>
                <Button type="submit">Create Invitation</Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {/* Active Team Table */}
      <Card>
        <CardHeader>
          <CardTitle>Active Team Members ({users.length})</CardTitle>
          <CardDescription>Verified personnel with access to this plant</CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-xs font-semibold uppercase tracking-wider text-[#64748B]">
                  <th className="px-5 py-3">Member</th>
                  <th className="px-5 py-3">Role</th>
                  <th className="px-5 py-3">Department & Shift</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {users.map((member) => (
                  <tr key={member.uid}>
                    <td className="px-5 py-3.5">
                      <p className="font-medium text-[#1E293B]">{member.name}</p>
                      <p className="text-xs text-[#64748B]">{member.email}</p>
                    </td>
                    <td className="px-5 py-3.5">
                      <RoleBadge role={member.role} />
                    </td>
                    <td className="px-5 py-3.5 text-xs text-[#475569]">
                      <p>{member.department}</p>
                      <p className="text-[#94A3B8]">{member.shift}</p>
                    </td>
                    <td className="px-5 py-3.5">
                      <Badge
                        variant={
                          member.status === "active" ? "success" : "secondary"
                        }
                      >
                        {member.status === "active" ? "Active" : "Disabled"}
                      </Badge>
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      {member.uid !== user?.uid && (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() =>
                            void updateUserStatus(
                              member.uid,
                              member.status === "active" ? "disabled" : "active"
                            )
                          }
                        >
                          {member.status === "active" ? "Disable" : "Re-enable"}
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* Invitations Table */}
      <Card>
        <CardHeader>
          <CardTitle>Invitations ({invitations.length})</CardTitle>
          <CardDescription>
            Share the invitation code with the team member to complete registration at /accept-invite
          </CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-xs font-semibold uppercase tracking-wider text-[#64748B]">
                  <th className="px-5 py-3">Invitee</th>
                  <th className="px-5 py-3">Assigned Role</th>
                  <th className="px-5 py-3">Invitation Code</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {invitations.map((inv) => (
                  <tr key={inv.id}>
                    <td className="px-5 py-3.5">
                      <p className="font-medium text-[#1E293B]">{inv.name}</p>
                      <p className="text-xs text-[#64748B]">{inv.email}</p>
                    </td>
                    <td className="px-5 py-3.5">
                      <RoleBadge role={inv.role} />
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-2">
                        <code className="rounded bg-[#F1F5F9] px-2 py-0.5 font-mono text-xs text-[#1E293B]">
                          {inv.token}
                        </code>
                        <button
                          type="button"
                          onClick={() => copyToken(inv.id, inv.token)}
                          className="rounded p-1 text-[#64748B] hover:bg-[#F1F5F9] hover:text-[#1E293B]"
                          aria-label="Copy invitation code"
                          title="Copy code"
                        >
                          {copiedId === inv.id ? (
                            <Check className="h-3.5 w-3.5 text-[#16A34A]" />
                          ) : (
                            <Copy className="h-3.5 w-3.5" />
                          )}
                        </button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="h-6 px-2 text-[11px]"
                          onClick={() => copyInviteLink(inv.id, inv.token)}
                        >
                          {copiedId === `link-${inv.id}` ? "Link Copied" : "Copy Link"}
                        </Button>
                      </div>
                    </td>
                    <td className="px-5 py-3.5">
                      <Badge
                        variant={
                          inv.status === "pending"
                            ? "warning"
                            : inv.status === "accepted"
                              ? "success"
                              : "secondary"
                        }
                      >
                        {inv.status}
                      </Badge>
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      {inv.status === "pending" && (
                        <Button
                          variant="ghost"
                          size="sm"
                          className="text-[#DC2626] hover:bg-[#FEF2F2] hover:text-[#DC2626]"
                          onClick={() => void revokeInvitation(inv.id)}
                        >
                          <XCircle className="h-3.5 w-3.5" />
                          Revoke
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
