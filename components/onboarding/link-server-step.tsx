"use client";

import { useState, type FormEvent } from "react";
import { useCreateServer } from "@/hooks/use-create-server";
import {useAsync} from "@/packages/shared/";
import {api} from "@/lib/api-client.ts";
import {Spinner} from "@astryxdesign/core/Spinner";

interface CreateServerStepProps {
    /** Called after the server is created. Refetch the server list and select the new server here (or in useCreateServer's onSuccess). */
    onComplete?: () => void | Promise<void>;
    onBack?: () => void;
    hasPrevious?: boolean;
}

export function LinkServerStep({ onComplete, onBack, hasPrevious }: CreateServerStepProps) {

    const { data: servers, error, loading, refetch } = useAsync(
        (signal) => api.get("/api/internal/v1/servers", { signal }),
        [],
    );

    if(loading){
        return (
            <Spinner/>
        )
    }

    if(error){
        return (
            <div>
                <p className="alert">{error.message}</p>
            </div>
        )
    }

    return(
        <div>
            <p>Now you have installed the plugin you need to link it to serverpulse</p>

        </div>
    );
}