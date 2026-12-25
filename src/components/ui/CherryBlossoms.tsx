const PETALS = [
  { left: '8%', size: 11, duration: '18s', delay: '0s' },
  { left: '22%', size: 9, duration: '22s', delay: '4s' },
  { left: '38%', size: 12, duration: '20s', delay: '9s' },
  { left: '58%', size: 10, duration: '24s', delay: '2s' },
  { left: '74%', size: 11, duration: '19s', delay: '7s' },
  { left: '88%', size: 9, duration: '23s', delay: '12s' },
  { left: '48%', size: 8, duration: '26s', delay: '15s' },
];

export function CherryBlossoms() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden hidden sm:block motion-reduce:hidden"
    >
      {PETALS.map((petal, idx) => (
        <span
          key={idx}
          className="cherry-petal"
          style={{
            left: petal.left,
            width: `${petal.size}px`,
            height: `${petal.size * 0.72}px`,
            animationDuration: petal.duration,
            animationDelay: petal.delay,
          }}
        />
      ))}
    </div>
  );
}
