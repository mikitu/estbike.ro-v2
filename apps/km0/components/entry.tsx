import type { ReactNode } from "react";
import { ArrowDownRight } from "lucide-react";

export function Wordmark() {
  return <span className="wordmark"><i>KM<span>0</span></i><span>ESTBIKE</span></span>;
}

export function Entry({ children, badge }: { children: ReactNode; badge?: string }) {
  return <main className="entry">
      <div className="art" aria-hidden="true">
        <div className="art-grid" />
        <div className="art-index">ESTBIKE <span>/</span> KM0</div>
        <div className="marker-scene">
          <div className="orbit orbit-outer" /><div className="orbit orbit-inner" />
          <div className="axis axis-x" /><div className="axis axis-y" />
          <div className="marker-shadow" />
          <div className="marker">
            <div className="marker-top"><span>ESTBIKE</span><span>KM</span></div>
            <div className="marker-face"><strong>0</strong><span className="marker-line" /></div>
          </div>
        </div>
        <div className="art-footer"><ArrowDownRight size={16} /><span>KILOMETRUL ZERO</span></div>
      </div>
      <div className="entry-content">
        <header className="entry-header"><Wordmark />{badge && <span className="demo-tag">{badge}</span>}</header>
        <section className="sign-in">{children}</section>
      </div>
    </main>;
}
