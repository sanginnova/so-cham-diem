import React from 'react';
import { Award, Calendar, CalendarDays, CalendarRange } from 'lucide-react';
import type { TabType } from '../types/navigation';

interface SummaryPeriodTabsProps {
  active: 'daily' | 'weekly' | 'monthly' | 'semester';
  onNavigateTab: (tab: TabType) => void;
}

export const SummaryPeriodTabs: React.FC<SummaryPeriodTabsProps> = ({
  active,
  onNavigateTab,
}) => {
  const items: Array<{ id: 'daily' | 'weekly' | 'monthly' | 'semester'; label: string; icon: React.FC<{ className?: string }> }> = [
    { id: 'daily', label: 'Tổng kết Ngày', icon: Calendar },
    { id: 'weekly', label: 'Tổng kết Tuần', icon: CalendarDays },
    { id: 'monthly', label: 'Tổng kết Tháng', icon: CalendarRange },
    { id: 'semester', label: 'Đánh giá Học kỳ', icon: Award },
  ];

  return (
    <div className="inline-flex flex-wrap items-center p-1 bg-slate-100 dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold gap-1 print:hidden">
      {items.map((item) => {
        const Icon = item.icon;
        const isActive = active === item.id;
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => onNavigateTab(item.id)}
            className={`px-3.5 py-1.5 rounded-lg transition flex items-center gap-1.5 cursor-pointer ${
              isActive
                ? 'bg-blue-600 text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-700'
            }`}
          >
            <Icon className="h-3.5 w-3.5" />
            <span>{item.label}</span>
          </button>
        );
      })}
    </div>
  );
};
