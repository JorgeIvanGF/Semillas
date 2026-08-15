import type { LucideIcon } from 'lucide-react';

interface MetricCardProps {
  label: string;
  value: string;
  icon: LucideIcon;
  tone?: 'blue' | 'yellow' | 'red' | 'emerald';
  sublabel?: string;
}

const TONES: Record<string, string> = {
  blue: 'bg-blue-900 text-white',
  yellow: 'bg-yellow-500 text-blue-900',
  red: 'bg-red-50 text-red-700 ring-1 ring-inset ring-red-600/20',
  emerald: 'bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-600/20',
};

export default function MetricCard({ label, value, icon: Icon, tone = 'blue', sublabel }: MetricCardProps) {
  const isSolid = tone === 'blue' || tone === 'yellow';
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-center justify-between mb-4">
        <p className="text-xs font-medium text-slate-500 uppercase tracking-wide">{label}</p>
        <div className={`h-8 w-8 rounded-lg flex items-center justify-center ${TONES[tone]} ${isSolid ? '' : ''}`}>
          <Icon size={16} />
        </div>
      </div>
      <p className="text-2xl font-bold text-blue-900">{value}</p>
      {sublabel && <p className="text-xs text-slate-400 mt-1">{sublabel}</p>}
    </div>
  );
}
