import type { Server } from 'node:http';

export const SECURITY_HEADERS: Record<string, string>;
export function createBugSightServer(): Server;
