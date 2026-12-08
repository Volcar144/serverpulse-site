import { createAuthClient } from "better-auth/client"
import { passkeyClient } from "@better-auth/passkey/client"
import { organizationClient } from "better-auth/client/plugins"
import { ac, owner, admin, member } from "./permissions"

export const authClient = createAuthClient({
    plugins: [
        passkeyClient() as any,
        organizationClient({
            ac,
            roles: { owner, admin, member },
        }),
    ]
})