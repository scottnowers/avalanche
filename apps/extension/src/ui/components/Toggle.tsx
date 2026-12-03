export function Toggle({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
}) {
  return (
    <span class="toggle">
      <input
        type="checkbox"
        checked={checked}
        aria-label={label}
        onChange={(e) => onChange((e.target as HTMLInputElement).checked)}
      />
      <span class="track" />
      <span class="thumb" />
    </span>
  );
}
