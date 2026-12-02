// Normal builds: no in-browser API. The demo build swaps in ./router.ts instead (see next.config.ts).
export const demoFetch: ((path: string, init: RequestInit) => Promise<Response>) | null = null;
