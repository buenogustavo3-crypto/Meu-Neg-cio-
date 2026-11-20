// Tipos das variáveis de ambiente públicas (os tipos base vêm de "vite/client", em tsconfig.json).
interface ImportMetaEnv {
  /** "1" apenas no build da prévia publicada no claude.ai (scripts/build-preview.mjs). */
  readonly VITE_PREVIEW_CLAUDE?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
