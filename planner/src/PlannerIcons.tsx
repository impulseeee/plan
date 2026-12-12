import type {ReactNode} from 'react'

function Line({children}:{children:ReactNode}) {
  return <svg width="24" height="24" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.85" strokeLinecap="round" strokeLinejoin="round">{children}</svg>
}

export function Sliders() {
  return <Line><path d="M2 7h5m6 0h9M2 17h10m6 0h4"/><circle cx="10" cy="7" r="3"/><circle cx="15" cy="17" r="3"/></Line>
}

export function Tea() {
  return <Line><path d="M2.5 10h15v3a7.5 7.5 0 0 1-15 0v-3Zm15 1h1.4a3 3 0 0 1 0 6H17M4 22h13M8 7c-1-2 2-3 1-5m3 5c-1-1.6 1.7-2.6 1-4.4"/></Line>
}

export function Morning() {
  return <Line><path d="M2 20h20m-16-2a6 6 0 0 1 12 0M12 2v4m-7.8-.8 2.6 2.6m13-2.6-2.6 2.6M1 13h3m16 0h3"/></Line>
}

export function Stopwatch() {
  return <Line><path d="M9.4 2h5.2M12 2v3.2m0 3.3v5"/><circle cx="12" cy="13.6" r="8.4"/></Line>
}

export function Bars() {
  return <Line><rect x="2" y="13" width="4.3" height="8.5" rx="1.35"/><rect x="9.85" y="8" width="4.3" height="13.5" rx="1.35"/><rect x="17.7" y="2" width="4.3" height="19.5" rx="1.35"/></Line>
}

export function WorkBag() {
  return <Line><rect x="2" y="6.5" width="20" height="15.2" rx="2.5"/><path d="M8 6.5V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2.5M2 11l8 1.5m4 0 8-1.5M10 12.4h4v1.3a1 1 0 0 1-1 1h-2a1 1 0 0 1-1-1z"/></Line>
}
