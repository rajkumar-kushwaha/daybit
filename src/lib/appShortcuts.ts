export type AppTab = 'today' | 'grid' | 'stats';

export function shortcutTab(search: string): AppTab | undefined {
  const tab = new URLSearchParams(search).get('tab');
  return tab === 'today' || tab === 'grid' || tab === 'stats' ? tab : undefined;
}

export function shortcutPath(pathname: string, search: string): string {
  const tab = shortcutTab(search);
  return tab ? `${pathname}?tab=${tab}` : pathname;
}
