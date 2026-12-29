export const mainFieldScreens = new Set(['home', 'tasks', 'guide', 'settings']);

export function fieldNavigationMotion(route: string, reduced: boolean | null): 'none' | 'fade' | 'fade_from_bottom' {
  if (reduced !== false || mainFieldScreens.has(route)) return 'none';
  if (route.endsWith('/index') || ['profile', 'diagnostics'].includes(route)) return 'fade';
  return 'fade_from_bottom';
}
