// src/lib/api-client.ts
import { createApi } from "@serverpulse/shared";
import type { Routes } from "@/generated/api-routes";

export const api = createApi<Routes>();