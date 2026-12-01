interface ArcReactorProps {
  active: boolean;
  size?: number;
}

export default function ArcReactor({ active, size = 48 }: ArcReactorProps) {
  return (
    <div
      className={`arc-reactor ${active ? "arc-reactor--active" : ""}`}
      style={{ width: size, height: size }}
      role="status"
      aria-label={active ? "Jarvis is thinking" : "Jarvis is idle"}
    >
      <div className="arc-reactor__ring arc-reactor__ring--outer" />
      <div className="arc-reactor__ring arc-reactor__ring--mid" />
      <div className="arc-reactor__core" />
    </div>
  );
}
