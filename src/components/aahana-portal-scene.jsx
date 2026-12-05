export default function AahanaPortalScene() {
  return (
    <div className="aahana-portal-scene" aria-hidden="true">
      <div className="aahana-portal-horizon" />
      <div className="aahana-portal-architecture aahana-portal-architecture--left" />
      <div className="aahana-portal-architecture aahana-portal-architecture--right" />
      <div className="aahana-portal-gate">
        <span className="aahana-portal-gate__outer" />
        <span className="aahana-portal-gate__inner" />
        <span className="aahana-portal-gate__core">A</span>
      </div>
      <div className="aahana-portal-runway">
        <span />
        <span />
        <span />
      </div>
      <div className="aahana-portal-reflection" />
    </div>
  );
}
