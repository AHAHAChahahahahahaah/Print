/// <reference types="vite/client" />
declare module "mammoth/mammoth.browser";
interface Window {
  Android?: {
    search(): void;
    send(config: string, data: string): void;
    stop(): void;
  };
  onPrinter: (name: string, url: string) => void;
  onJob: (message: string, end: boolean) => void;
}
