"use client";

import { useEffect, useState } from "react";
import { authClient, useAuth } from "@serverpulse/shared";

export default function SettingsPage() {
    const { session } = useAuth();
    const orgId = (session as any)?.session?.activeOrganizationId as string | undefined;
    const [org, setOrg] = useState<any>(null);
    const [orgs, setOrgs] = useState<any[]>([]);
    const [members, setMembers] = useState<any[]>([]);
    const [invitations, setInvitations] = useState<any[]>([]);
    const [name, setName] = useState("");
    const [email, setEmail] = useState("");
    const [profileName, setProfileName] = useState("");

    const refresh = async () => {
        if (!orgId) return;
        const o = await (authClient as any).organization.getFullOrganization({ query: { organizationId: orgId } });
        setOrg(o?.data ?? o);
        setName(o?.data?.name ?? o?.name ?? "");
        const m = await (authClient as any).organization.listMembers({ query: { organizationId: orgId } });
        setMembers((m?.data?.members ?? m?.members ?? []) as any[]);
        const inv = await (authClient as any).organization.listInvitations({ query: { organizationId: orgId } });
        setInvitations((inv?.data ?? inv ?? []) as any[]);
        const list = await (authClient as any).organization.list();
        setOrgs(list?.data ?? list ?? []);
    };

    useEffect(() => { refresh(); }, [orgId]);

    const rename = async () => {
        if (!orgId) return;
        await (authClient as any).organization.update({ data: { name: name || org?.name }, organizationId: orgId });
        await refresh();
    };

    const invite = async () => {
        if (!orgId || !email) return;
        await (authClient as any).organization.inviteMember({ email, role: "member", organizationId: orgId });
        setEmail("");
        await refresh();
    };

    const removeMember = async (memberIdOrEmail: string) => {
        if (!orgId) return;
        await (authClient as any).organization.removeMember({ memberIdOrEmail, organizationId: orgId });
        await refresh();
    };

    const changeRole = async (memberId: string, role: string) => {
        if (!orgId) return;
        await (authClient as any).organization.updateMemberRole({ memberId, role, organizationId: orgId });
        await refresh();
    };

    const revoke = async (invitationId: string) => {
        await (authClient as any).organization.cancelInvitation({ invitationId });
        await refresh();
    };

    const deleteOrg = async () => {
        if (!orgId) return;
        await (authClient as any).organization.delete({ organizationId: orgId });
    };

    return (
        <div className="p-6 space-y-8">
            <h1 className="text-2xl font-bold">Settings</h1>

            <section className="space-y-2">
                <h2 className="text-lg font-semibold">Profile</h2>
                <div className="flex gap-2">
                    <input value={profileName} onChange={(e) => setProfileName(e.target.value)} placeholder="Your name" className="border rounded px-2 py-1" />
                    <button onClick={async () => { await (authClient as any).updateUser?.({ name: profileName }); }} className="px-3 py-1 rounded bg-primary text-primary-foreground">Save</button>
                </div>
            </section>

            <section className="space-y-2">
                <h2 className="text-lg font-semibold">Organisations</h2>
                <ul className="space-y-1">
                    {orgs.map((o: any) => (
                        <li key={o.id} className="flex items-center gap-2">
                            <span className="flex-1">{o.name}</span>
                            {o.id !== orgId && (
                                <button onClick={async () => { await (authClient as any).organization.setActive({ organizationId: o.id }); await refresh(); }} className="px-2 py-1 rounded border">Switch</button>
                            )}
                            {o.id === orgId && <span className="text-xs text-muted-foreground">(active)</span>}
                        </li>
                    ))}
                </ul>
            </section>

            <section className="space-y-2">
                <h2 className="text-lg font-semibold">Organisation</h2>
                <p className="text-sm text-muted-foreground">Active: {org?.name ?? orgId}</p>
                <div className="flex gap-2">
                    <input value={name || org?.name || ""} onChange={(e) => setName(e.target.value)} className="border rounded px-2 py-1" />
                    <button onClick={rename} className="px-3 py-1 rounded bg-primary text-primary-foreground">Rename</button>
                </div>
            </section>

            <section className="space-y-2">
                <h2 className="text-lg font-semibold">Members</h2>
                <ul className="space-y-1">
                    {members.map((m: any) => (
                        <li key={m.id} className="flex items-center gap-2">
                            <span className="flex-1">{m.user?.email ?? m.userId}</span>
                            <select value={m.role} onChange={(e) => changeRole(m.id, e.target.value)} className="border rounded px-1">
                                <option value="member">member</option>
                                <option value="admin">admin</option>
                                <option value="owner">owner</option>
                            </select>
                            <button onClick={() => removeMember(m.id)} className="text-destructive">Remove</button>
                        </li>
                    ))}
                </ul>
            </section>

            <section className="space-y-2">
                <h2 className="text-lg font-semibold">Invite</h2>
                <form onSubmit={(e) => { e.preventDefault(); invite(); }} className="flex gap-2">
                    <input value={email} onChange={(e) => setEmail(e.target.value)} placeholder="email@example.com" className="border rounded px-2 py-1" />
                    <button type="submit" className="px-3 py-1 rounded bg-primary text-primary-foreground">Invite</button>
                </form>
            </section>

            <section className="space-y-2">
                <h2 className="text-lg font-semibold">Pending invitations</h2>
                <ul className="space-y-1">
                    {invitations.map((inv: any) => (
                        <li key={inv.id} className="flex items-center gap-2">
                            <span className="flex-1">{inv.email} ({inv.role})</span>
                            <button onClick={() => revoke(inv.id)} className="text-destructive">Revoke</button>
                        </li>
                    ))}
                </ul>
            </section>

            <section className="space-y-2">
                <h2 className="text-lg font-semibold">Danger zone</h2>
                <div className="flex gap-2">
                    <button onClick={deleteOrg} className="px-3 py-1 rounded border border-destructive text-destructive">Delete organisation</button>
                </div>
                <p className="text-xs text-muted-foreground">Deletion is blocked while servers exist.</p>
            </section>
        </div>
    );
}