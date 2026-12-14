export default {
  base: "./",
  build: {
    chunkSizeWarningLimit: 850,
    rollupOptions: {
      onwarn(warning: {code: string; message: string}, warn: (w: any) => void) {
        // Lucide publishes React Server Component boundaries. The app is fully client-side.
        if (warning.code === "MODULE_LEVEL_DIRECTIVE" && warning.message.includes("lucide-react")) return;
        warn(warning);
      }
    }
  }
}
