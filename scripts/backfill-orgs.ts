import "dotenv/config";
import { db } from "../prisma/db";

const dryRun = process.argv.includes("--dry-run");

async function main() {
    const users = await db.user.findMany({
        where: { servers: { some: {} } },
        include: { servers: true, members: true },
    });

    let created = 0;
    let updated = 0;

    for (const user of users) {
        const hasOrg = user.members.length > 0;
        let orgId: string | null = hasOrg ? user.members[0].organizationId : null;

        const serversWithoutOrg = user.servers.filter((s) => !s.organizationId);
        if (serversWithoutOrg.length === 0 && hasOrg) continue;

        if (!hasOrg) {
            const slug = `personal-${user.id.slice(0, 8)}-${Math.random().toString(36).slice(2, 6)}`;
            if (dryRun) {
                console.log(`[dry-run] would create org for user ${user.id} (${user.email})`);
            } else {
                const org = await db.organization.create({
                    data: { id: crypto.randomUUID(), name: user.name || user.email, slug, createdAt: new Date() },
                });
                await db.member.create({
                    data: { id: crypto.randomUUID(), organizationId: org.id, userId: user.id, role: "owner", createdAt: new Date() },
                });
                orgId = org.id;
                created++;
            }
        }

        if (orgId && serversWithoutOrg.length > 0) {
            if (dryRun) {
                console.log(`[dry-run] would set organizationId=${orgId} on ${serversWithoutOrg.length} servers for user ${user.id}`);
            } else {
                await db.server.updateMany({
                    where: { id: { in: serversWithoutOrg.map((s) => s.id) } },
                    data: { organizationId: orgId },
                });
                updated += serversWithoutOrg.length;
            }
        }
    }

    console.log(`Done. orgs created: ${created}, servers updated: ${updated}${dryRun ? " (dry run)" : ""}`);
}

main()
    .catch((e) => { console.error(e); process.exit(1); })
    .finally(() => db.$disconnect());