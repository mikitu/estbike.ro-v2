import type { ReactNode } from "react";

const forms = {
  oil: <><path d="M2 12h6l2 3h5l4-5 3 1-5 7H8l-4-3H2v-3zm8-1V8h5v3M9 8h7" /><path d="M21 17c-1 1-1 2 0 3 1-1 1-2 0-3Z" /></>,
  suspension: <><path d="m5 19 14-14m-13 9 4 4m-1-7 4 4m-1-7 4 4m-1-7 4 4" /><circle cx="4" cy="20" r="2" /><circle cx="20" cy="4" r="2" /></>,
  engine: <><path d="M2 10v7m0-3h3m0-3h4l3-3h5l2 3h3v7h-4l-2 2h-5l-5-4H5zm6-3V5m-4 0h9" /><path d="m14 10-2 4h3l-1 3" /></>,
  moto: <><circle cx="5" cy="17" r="3.7" /><circle cx="19" cy="17" r="3.7" /><path d="m5 17 4-6h6m4 6-3.6-9H19M9 11 6 9H3m4 5 4 4h4l2-4" /></>,
  atv: <><circle cx="5" cy="17" r="3.5" /><circle cx="19" cy="17" r="3.5" /><path d="M8.5 17h7M2 12h6l3 2h3l2-3h6m-18 1 2-4h6l2 3m2 0 1-4h3" /></>,
  snowmobile: <><path d="M3 19h17l3-2M4 16h9l2-3 5-1m-2 5-2-4m-12 3 2-3h5l2-5h4m-2-3 2 3 3 1M2 17l1 2" /><circle cx="6" cy="17" r="1" /></>,
  watercraft: <><path d="M2 15h20l-3 4H5l-3-4zm3 0 3-3h5l3-4h4m-4 0-2 7M2 22c3 0 3-1 5-1s2 1 5 1 3-1 5-1 2 1 5 1" /></>,
} satisfies Record<string, ReactNode>;

export function serviceIcon(name: keyof typeof forms) {
  return function ServiceIcon() {
    return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.55" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{forms[name]}</svg>;
  };
}
