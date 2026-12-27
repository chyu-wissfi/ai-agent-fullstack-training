import { defineConfig } from "vite";
import vue from "@vitejs/plugin-vue";
import { viteSingleFile } from "vite-plugin-singlefile";
export default defineConfig({ server: { fs: { allow: [".", "../../examples"] } }, plugins: [vue(), viteSingleFile()] });
