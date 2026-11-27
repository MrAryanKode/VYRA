import type { SVGProps } from "react";

const base = (p: SVGProps<SVGSVGElement>) => ({ width: 18, height: 18, viewBox: "0 0 24 24", fill: "currentColor", "aria-hidden": true, ...p });

export const Play = (p: SVGProps<SVGSVGElement>) => (<svg {...base(p)}><path d="M8 5.6v12.8a1 1 0 0 0 1.5.86l10.2-6.4a1 1 0 0 0 0-1.72L9.5 4.74A1 1 0 0 0 8 5.6Z" /></svg>);
export const Pause = (p: SVGProps<SVGSVGElement>) => (<svg {...base(p)}><rect x="6" y="5" width="4.2" height="14" rx="1.3" /><rect x="13.8" y="5" width="4.2" height="14" rx="1.3" /></svg>);
export const Next = (p: SVGProps<SVGSVGElement>) => (<svg {...base(p)}><path d="M5 6.4v11.2a.9.9 0 0 0 1.4.75l8-5.6a.9.9 0 0 0 0-1.5l-8-5.6A.9.9 0 0 0 5 6.4Z" /><rect x="16.6" y="5.5" width="2.6" height="13" rx="1.1" /></svg>);
export const Prev = (p: SVGProps<SVGSVGElement>) => (<svg {...base(p)}><path d="M19 6.4v11.2a.9.9 0 0 1-1.4.75l-8-5.6a.9.9 0 0 1 0-1.5l8-5.6A.9.9 0 0 1 19 6.4Z" /><rect x="4.8" y="5.5" width="2.6" height="13" rx="1.1" /></svg>);
export const Gear = (p: SVGProps<SVGSVGElement>) => (<svg {...base({ fill: "none", stroke: "currentColor", strokeWidth: 1.7, strokeLinecap: "round", ...p })}><circle cx="12" cy="12" r="3" /><path d="M12 3.5v2M12 18.5v2M3.5 12h2M18.5 12h2M6 6l1.4 1.4M16.6 16.6 18 18M18 6l-1.4 1.4M7.4 16.6 6 18" /></svg>);
export const Chevron = (p: SVGProps<SVGSVGElement>) => (<svg {...base({ fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round", ...p })}><path d="m6 14 6-6 6 6" /></svg>);
export const Back = (p: SVGProps<SVGSVGElement>) => (<svg {...base({ fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round", ...p })}><path d="m14 6-6 6 6 6" /></svg>);
export const Note = (p: SVGProps<SVGSVGElement>) => (<svg {...base(p)}><path d="M16 4.5v10.2a3.3 3.3 0 1 1-1.8-2.95V7.2l-5.4 1.3v8.2a3.3 3.3 0 1 1-1.8-2.95V6.6a1 1 0 0 1 .77-.97l6.4-1.55A1 1 0 0 1 16 4.5Z" /></svg>);
const stroke = (p: SVGProps<SVGSVGElement>) => base({ fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round", strokeLinejoin: "round", ...p });
export const Phone = (p: SVGProps<SVGSVGElement>) => (<svg {...stroke(p)}><path d="M5 4h3.2l1.6 4-2 1.3a11 11 0 0 0 5.9 5.9l1.3-2 4 1.6V18a2 2 0 0 1-2 2A15 15 0 0 1 3 6a2 2 0 0 1 2-2Z" /></svg>);
export const Cal = (p: SVGProps<SVGSVGElement>) => (<svg {...stroke(p)}><rect x="4" y="5.5" width="16" height="14.5" rx="3" /><path d="M8 3.5v4M16 3.5v4M4 10.5h16" /></svg>);
export const Mail = (p: SVGProps<SVGSVGElement>) => (<svg {...stroke(p)}><rect x="3.5" y="5.5" width="17" height="13" rx="3" /><path d="m4.5 8 7.5 5.5L19.5 8" /></svg>);
export const Bolt = (p: SVGProps<SVGSVGElement>) => (<svg {...stroke(p)}><path d="M13 3 5.5 13.2h5.2L10 21l7.5-10.2h-5.2L13 3Z" /></svg>);
export const Chat = (p: SVGProps<SVGSVGElement>) => (<svg {...stroke(p)}><path d="M5 5.5h14a1.5 1.5 0 0 1 1.5 1.5v8a1.5 1.5 0 0 1-1.5 1.5H11l-4.5 3v-3H5A1.5 1.5 0 0 1 3.5 15V7A1.5 1.5 0 0 1 5 5.5Z" /></svg>);
