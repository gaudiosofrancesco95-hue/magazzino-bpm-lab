// Icone lineari (stile 24px, tratto 1.75) — nessuna dipendenza esterna.
const base = {
  viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.75,
  strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true,
}
const make = (d) => {
  const Icon = (props) => <svg {...base} {...props}>{d}</svg>
  return Icon
}

export const IconBox = make(<><path d="M3.5 7.5 12 3l8.5 4.5v9L12 21l-8.5-4.5z" /><path d="M3.5 7.5 12 12l8.5-4.5M12 12v9" /></>)
export const IconPlus = make(<path d="M12 5v14M5 12h14" />)
export const IconMinus = make(<path d="M5 12h14" />)
export const IconAlert = make(<><path d="M12 3.5 2.5 20h19z" /><path d="M12 10v4.5M12 17.5v.01" /></>)
export const IconHistory = make(<><path d="M3 12a9 9 0 1 0 2.6-6.4L3 8" /><path d="M3 3.5V8h4.5M12 7.5V12l3 2" /></>)
export const IconSearch = make(<><circle cx="11" cy="11" r="6.5" /><path d="m20 20-4.4-4.4" /></>)
export const IconX = make(<path d="M6 6l12 12M18 6 6 18" />)
export const IconCamera = make(<><path d="M4 8h3l1.6-2.5h6.8L17 8h3v11H4z" /><circle cx="12" cy="13" r="3.5" /></>)
export const IconUpload = make(<><path d="M12 15V4M7.5 8.5 12 4l4.5 4.5" /><path d="M4 15v5h16v-5" /></>)
export const IconImage = make(<><rect x="3.5" y="4.5" width="17" height="15" rx="1.5" /><circle cx="9" cy="10" r="1.6" /><path d="m4 18 5.5-5 4 3.5 2.5-2 4 3.5" /></>)
export const IconPin = make(<><path d="M12 21s-6.5-6-6.5-11a6.5 6.5 0 0 1 13 0c0 5-6.5 11-6.5 11z" /><circle cx="12" cy="10" r="2.2" /></>)
export const IconMore = make(<><circle cx="5" cy="12" r="1" /><circle cx="12" cy="12" r="1" /><circle cx="19" cy="12" r="1" /></>)
export const IconDownload = make(<><path d="M12 4v11M7.5 10.5 12 15l4.5-4.5" /><path d="M4 15v5h16v-5" /></>)
export const IconTag = make(<><path d="M3.5 12.5V4h8.5l8.5 8.5-8.5 8.5z" /><circle cx="8" cy="8.5" r="1.3" /></>)
export const IconArchive = make(<><rect x="3" y="4" width="18" height="4.5" rx="1" /><path d="M4.5 8.5V20h15V8.5M10 12.5h4" /></>)
export const IconRestore = make(<><path d="M4 12a8 8 0 1 0 2.3-5.6L4 8.5" /><path d="M4 4v4.5h4.5" /></>)
export const IconEdit = make(<><path d="M4 20h4L19 9l-4-4L4 16z" /><path d="m13.5 6.5 4 4" /></>)
export const IconLogout = make(<><path d="M14 4h5v16h-5M10 8l-4 4 4 4M6 12h10" /></>)
export const IconCheck = make(<path d="m5 12.5 4.5 4.5L19 7.5" />)
export const IconInfo = make(<><circle cx="12" cy="12" r="9" /><path d="M12 11v5.5M12 7.5v.01" /></>)
export const IconSort = make(<path d="M7 4v16M3.5 16.5 7 20l3.5-3.5M17 20V4M13.5 7.5 17 4l3.5 3.5" />)
export const IconDatabase = make(<><ellipse cx="12" cy="5.5" rx="7.5" ry="2.5" /><path d="M4.5 5.5v13c0 1.4 3.4 2.5 7.5 2.5s7.5-1.1 7.5-2.5v-13M4.5 12c0 1.4 3.4 2.5 7.5 2.5s7.5-1.1 7.5-2.5" /></>)
export const IconShield = make(<><path d="M12 3 4.5 6v6c0 4.5 3.2 7.8 7.5 9 4.3-1.2 7.5-4.5 7.5-9V6z" /><path d="m9 12 2.2 2.2L15.5 10" /></>)
export const IconSync = make(<><path d="M4 12a8 8 0 0 1 13.7-5.6L20 8.5M20 4v4.5h-4.5" /><path d="M20 12a8 8 0 0 1-13.7 5.6L4 15.5M4 20v-4.5h4.5" /></>)
