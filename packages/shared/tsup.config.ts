import { defineConfig } from "tsup";

export default defineConfig({
    entry: ["src/*.ts", "src/*.tsx", "!src/**/*.test.ts", "!src/**/*.test.tsx"],
    format: ["esm"],
    dts: true,
    splitting: false,
    sourcemap: true,
    clean: true,
    bundle: false,
    treeshake: true,
    minify: false,
    outDir: "dist",
});