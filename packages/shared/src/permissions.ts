import { createAccessControl } from "better-auth/plugins/access";
import { defaultStatements, adminAc, ownerAc, memberAc } from "better-auth/plugins/organization/access";

export const statement = {
    ...defaultStatements,
    server: ["view", "create", "update", "delete", "rotateKey"],
} as const;

export const ac = createAccessControl(statement);

export const member = ac.newRole({
    ...memberAc.statements,
    server: ["view"],
});

export const admin = ac.newRole({
    ...adminAc.statements,
    server: ["view", "create", "update", "rotateKey"],
});

export const owner = ac.newRole({
    ...ownerAc.statements,
    server: ["view", "create", "update", "delete", "rotateKey"],
});