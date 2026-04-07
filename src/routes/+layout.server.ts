import type { LayoutServerLoad } from './$types';
import { loadWorkspaceLayoutData } from '$lib/services/planning/workspace-route-data';

export const load = (async () => loadWorkspaceLayoutData()) satisfies LayoutServerLoad;
