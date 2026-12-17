// Icônes au trait, dessinées en ligne : aucune police ni ressource externe.
const P = {
  gauge: 'M12 14l4-4M3.5 18a9.5 9.5 0 1 1 17 0', bell: 'M6 9a6 6 0 0 1 12 0c0 6 2.5 7 2.5 7h-17S6 15 6 9M10 20a2.2 2.2 0 0 0 4 0', users: 'M16 20v-1.5a3.5 3.5 0 0 0-3.5-3.5h-6A3.5 3.5 0 0 0 3 18.5V20M9.5 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7M21 20v-1.5a3.5 3.5 0 0 0-2.6-3.4M15.5 4.2a3.5 3.5 0 0 1 0 6.7',
  store: 'M4 10v10h16V10M2.8 9 5 4h14l2.2 5M9 20v-6h6v6M3 9.2a3 3 0 0 0 6 0 3 3 0 0 0 6 0 3 3 0 0 0 6 0', brief: 'M4 8h16v11H4zM9 8V5h6v3M4 13h16', flag: 'M5 21V4M5 4h12l-2 4 2 4H5', live: 'M12 13a1 1 0 1 0 0-2 1 1 0 0 0 0 2M8.5 15.5a5 5 0 0 1 0-7M15.5 8.5a5 5 0 0 1 0 7M5.6 18.4a9 9 0 0 1 0-12.8M18.4 5.6a9 9 0 0 1 0 12.8',
  calendar: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4', rocket: 'M5 15c-1.5 1.3-2 5-2 5s3.700-.5 5-2M9 15l-3-3c1-5 4.500-8.500 12-9-.5 7.500-4 11-9 12zM15 9a1 1 0 1 0 0-.1', star: 'M12 3.500l2.600 5.400 5.900.800-4.300 4.100 1 5.900L12 16.900l-5.200 2.800 1-5.900L3.500 9.700l5.900-.8z', inbox: 'M4 13l2.500-8h11L20 13v6H4zM4 13h5l1.200 2.500h3.600L15 13h5',
  server: 'M4 4h16v6H4zM4 14h16v6H4zM8 7h.01M8 17h.01', bug: 'M8 8a4 4 0 0 1 8 0M7 10h10v5a5 5 0 0 1-10 0zM3 13h4M17 13h4M4 7l3 3M20 7l-3 3M4 20l3.500-3M20 20l-3.500-3', cog: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6M12 2.500v3M12 18.500v3M21.500 12h-3M5.500 12h-3M18.700 5.300l-2.100 2.100M7.400 16.600l-2.100 2.100M18.700 18.700l-2.100-2.100M7.400 7.400 5.300 5.300', book: 'M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3zM5 17a3 3 0 0 1 3-3h11M9 8h6',
  search: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14M20.500 20.500 16 16', menu: 'M4 7h16M4 12h16M4 17h16', close: 'M6 6l12 12M18 6 6 18', check: 'M5 12.500l4.500 4.500L19 7', alert: 'M12 4 2.800 20h18.400zM12 10v4.500M12 17.300h.01', refresh: 'M20 11a8 8 0 0 0-14.500-4L3 9.500M3 4.500v5h5M4 13a8 8 0 0 0 14.500 4l2.500-2.500M21 19.500v-5h-5', back: 'M15 5l-7 7 7 7', out: 'M14 4h5v16h-5M3 12h11M10 8l4 4-4 4', open: 'M14 4h6v6M20 4l-9 9M18 14v6H4V6h6', lock: 'M6 11h12v9H6zM8.500 11V8a3.500 3.500 0 0 1 7 0v3', coin: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18M15.5 8.7a4 4 0 1 0 0 6.6M7.5 11h5.5M7.5 13.2h4.5', download: 'M12 4v11M7.5 11l4.500 4.500 4.500-4.500M4 20h16', plus: 'M12 5v14M5 12h14', heart: 'M12 20S4 15 4 9.500A4.200 4.200 0 0 1 12 7a4.200 4.200 0 0 1 8 2.500C20 15 12 20 12 20',
}
export default function Icon({ name, size = 20, title }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" style={{ flex: 'none' }} role={title ? 'img' : undefined} aria-label={title} aria-hidden={title ? undefined : true}>
      <path d={P[name] ?? ''} />
    </svg>
  )
}
