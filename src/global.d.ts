import type { VyraApi } from "./types";

declare global {
  interface Window {
    vyra: VyraApi;
    __vyraAudioInit?: () => Promise<boolean>;
  }
}
export {};
