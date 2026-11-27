'use client';

const scoreColors: Record<string, string> = {
  hot: 'bg-hot/15 text-hot border-hot/30',
  warm: 'bg-warm/15 text-warm border-warm/30',
  cold: 'bg-cold/15 text-cold border-cold/30',
};

const stageColors: Record<string, string> = {
  new: 'bg-accent/15 text-accent border-accent/30',
  qualifying: 'bg-blue-500/15 text-blue-400 border-blue-500/30',
  visit_booked: 'bg-purple-500/15 text-purple-400 border-purple-500/30',
  won: 'bg-success/15 text-success border-success/30',
  lost: 'bg-cold/15 text-cold border-cold/30',
};

const visitStatusColors: Record<string, string> = {
  scheduled: 'bg-accent/15 text-accent border-accent/30',
  completed: 'bg-success/15 text-success border-success/30',
  cancelled: 'bg-cold/15 text-cold border-cold/30',
  no_show: 'bg-hot/15 text-hot border-hot/30',
};

interface BadgeProps {
  label?: string;
  score?: 'hot' | 'warm' | 'cold' | string | null;
  stage?: 'new' | 'qualifying' | 'visit_booked' | 'won' | 'lost' | string | null;
  status?: 'scheduled' | 'completed' | 'cancelled' | 'no_show' | string | null;
  type?: 'score' | 'stage' | 'visit' | 'default';
}

export default function Badge({ label, score, stage, status, type = 'default' }: BadgeProps) {
  let resolvedLabel = label || score || stage || status || '—';
  let colorClass = 'bg-card text-text-secondary border-border';

  if (score && scoreColors[score]) {
    colorClass = scoreColors[score];
  } else if (stage && stageColors[stage]) {
    colorClass = stageColors[stage];
  } else if (status && visitStatusColors[status]) {
    colorClass = visitStatusColors[status];
  } else if (type === 'score' && label && scoreColors[label]) {
    colorClass = scoreColors[label];
  } else if (type === 'stage' && label && stageColors[label]) {
    colorClass = stageColors[label];
  } else if (type === 'visit' && label && visitStatusColors[label]) {
    colorClass = visitStatusColors[label];
  }

  const displayLabel = resolvedLabel.replace(/_/g, ' ');

  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border capitalize ${colorClass}`}
    >
      {displayLabel}
    </span>
  );
}
