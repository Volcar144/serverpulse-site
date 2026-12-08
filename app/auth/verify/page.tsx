import { Suspense } from "react";
import { VerifyEmail } from "@/components/verify-email";
import { Spinner } from '@astryxdesign/core/Spinner'

export default function VerifyPage() {
    return (
        <main className="flex min-h-screen items-center justify-center bg-background px-4 py-12">
            <Suspense fallback={<div><Spinner/></div>}>
                <VerifyEmail />
            </Suspense>
        </main>
    );
}