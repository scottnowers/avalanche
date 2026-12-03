import { LEVELS, LEVEL_LABELS, type Level } from '../../common/constants';

export function LevelSelector({
  value,
  onChange,
}: {
  value: Level;
  onChange: (level: Level) => void;
}) {
  return (
    <div class="segmented" role="radiogroup" aria-label="Containment level">
      {LEVELS.map((level) => (
        <button
          key={level}
          role="radio"
          aria-checked={value === level}
          onClick={() => onChange(level)}
        >
          {LEVEL_LABELS[level]}
        </button>
      ))}
    </div>
  );
}
