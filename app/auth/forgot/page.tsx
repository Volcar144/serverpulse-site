import { Suspense } from "react";
import { Spinner } from '@astryxdesign/core/Spinner'
import {ForgotPassword} from "@/components/forgot-password.tsx";

export default function VerifyPage() {
    return (
        <main className="flex min-h-screen items-center justify-center bg-background px-4 py-12">
            <Suspense fallback={<div><Spinner/></div>}>
                <ForgotPassword />
            </Suspense>
        </main>
    );
}