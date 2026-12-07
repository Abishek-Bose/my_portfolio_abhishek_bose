// "Full stack" mark: three flat slabs stacked and centred, narrowing upwards,
// so it reads as one object rather than as text lines. Each slab has a grey
// twin 3 units to the left; the sliver it leaves gives the two-tone layered look.
// Decorative only, and sized by the caller.
export default function StackMark({ className }) {
  return (
    <svg viewBox="0 0 28 28" className={className} aria-hidden="true" focusable="false">
      <rect x="8" y="0" width="9" height="8" className="fill-accent-muted" />
      <rect x="4" y="10" width="17" height="8" className="fill-accent-muted" />
      <rect x="0" y="20" width="25" height="8" className="fill-accent-muted" />
      <rect x="11" y="0" width="9" height="8" fill="currentColor" />
      <rect x="7" y="10" width="17" height="8" fill="currentColor" />
      <rect x="3" y="20" width="25" height="8" fill="currentColor" />
    </svg>
  );
}
