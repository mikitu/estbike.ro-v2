export default function RideLoading() {
  return <main className="rt rt-loading" id="continut" aria-busy="true" aria-label="Se încarcă Ride Together">
    <div className="rt-loading-hero"/><div className="shell rt-content">
      <div className="site-panel rt-loading-panel"/>
      <div className="rt-cards">{Array.from({ length: 4 }, (_, index) => <div className="site-panel rt-loading-card" key={index}/>)}</div>
    </div>
  </main>;
}
