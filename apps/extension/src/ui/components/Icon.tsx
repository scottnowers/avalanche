/**
 * The "cryo iris" mark: six aperture blades in six-fold snowflake symmetry
 * around a hexagonal opening. Monochrome, uses currentColor.
 */
export function CryoIris({ size = 20 }: { size?: number }) {
  const blades = [];
  for (let i = 0; i < 6; i++) {
    blades.push(
      <path
        key={i}
        d="M12 2.2 L16.9 5.05 L13.6 6.95 L12 6.05 L10.4 6.95 L12 2.2 Z"
        transform={`rotate(${i * 60} 12 12)`}
      />,
    );
  }
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      {blades}
      <path
        d="M12 7.6 L15.8 9.8 L15.8 14.2 L12 16.4 L8.2 14.2 L8.2 9.8 Z M12 9.9 L10.2 10.95 L10.2 13.05 L12 14.1 L13.8 13.05 L13.8 10.95 Z"
        fillRule="evenodd"
      />
    </svg>
  );
}

export function Wordmark({ iconSize = 18 }: { iconSize?: number }) {
  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: '7px',
        font: '700 15px var(--font-display)',
        letterSpacing: '0.08em',
        color: 'var(--text)',
      }}
    >
      <CryoIris size={iconSize} />
      AVALANCHE
    </span>
  );
}
