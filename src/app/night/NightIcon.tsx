const paths={
  memo:'M12 5H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h13a2 2 0 0 0 2-2v-6 M10 15l1-4L19 3l3 3-8 8-4 1Z M17 5l3 3',
  album:'M12 6c-3-3-7-3-10-2v15c4-1 7-1 10 2 3-3 6-3 10-2V4c-3-1-7-1-10 2Zm0 0v15',
  sound:'M8 17V6l13-3v12 M8 9l13-3 M8 17c0 4-6 5-6 2s6-5 6-2Zm13-2c0 4-6 5-6 2s6-5 6-2Z',
  settings:'M9.5 3.5l.6-2h3.8l.6 2 2 .9 2.1-.6 2.4 3-1.2 1.8.4 2.2 1.8 1.4-.9 3.7-2.2.4-1.5 1.6-.2 2.2-3.7 1.1-1.5-1.6-2.2-.2-1.8 1.2-3-2.3.5-2.2-.9-2-2.1-.5V10l2.1-.6.9-2-.5-2.1L7.6 3l1.9.5Z M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z',
  sleep:'M20 15A9 9 0 0 1 9 3a9 9 0 1 0 11 12Z',
  display:'M3 4h18v13H3z M12 17v4m-5 0h10',
  data:'M3 6c0-5 18-5 18 0s-18 5-18 0Zm0 0v12c0 5 18 5 18 0V6 M3 12c0 5 18 5 18 0',
}
export function NightIcon({name}:{name:keyof typeof paths}){
  return <svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true"><path d={paths[name]}/></svg>
}
