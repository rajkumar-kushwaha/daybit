import { ListChecks, Calendar, Plus, BarChart2 } from 'lucide-react';
import type { AppTab } from '../lib/appShortcuts';

interface MobileBottomBarProps {
  activeTab: AppTab;
  onTabChange: (tab: AppTab) => void;
  onOpenAddModal: () => void;
}

const items = [
  { tab: 'today', label: 'Today', Icon: ListChecks },
  { tab: 'grid', label: 'Month', Icon: Calendar },
  { tab: 'new', label: 'New', Icon: Plus },
  { tab: 'stats', label: 'Stats', Icon: BarChart2 },
] as const;

export function MobileBottomBar({ activeTab, onTabChange, onOpenAddModal }: MobileBottomBarProps) {
  return (
    <nav aria-label="Mobile Navigation" className="fixed inset-x-0 bottom-0 z-40 border-t border-[var(--daybit-border)] bg-[var(--daybit-panel)] pb-safe sm:hidden">
      <div className="mx-auto grid max-w-md grid-cols-4 gap-1 px-3 pt-1.5">
        {items.map(({ tab, label, Icon }) => {
          const selected = tab === activeTab;
          return (
            <button
              key={tab}
              type="button"
              aria-current={selected ? 'page' : undefined}
              aria-label={tab === 'new' ? 'Add New Habit' : undefined}
              onClick={tab === 'new' ? onOpenAddModal : () => onTabChange(tab)}
              className={`flex min-h-12 flex-col items-center justify-center gap-1 rounded-lg px-1 text-[11px] font-medium transition-colors ${selected ? 'bg-[var(--daybit-subtle)] font-semibold text-[var(--daybit-text)]' : 'text-[var(--daybit-muted)] hover:bg-[var(--daybit-subtle)]'}`}
            >
              <Icon size={19} strokeWidth={selected || tab === 'new' ? 2.2 : 1.7} aria-hidden="true" />
              {label}
            </button>
          );
        })}
      </div>
    </nav>
  );
}
