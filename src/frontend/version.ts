// eslint-disable-next-line @typescript-eslint/naming-convention -- injected by vite define
declare const __APP_VERSION__: string | undefined;

/** package.json version, injected by Vite ("dev" in tests) */
export const APP_VERSION: string = typeof __APP_VERSION__ !== "undefined" ? __APP_VERSION__ : "dev";
