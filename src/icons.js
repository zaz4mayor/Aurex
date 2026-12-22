// Small line icons used throughout the navigation.
const paths = {
  bell: '<path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 20a2 2 0 0 0 4 0"/>',
  overview: '<rect x="3" y="3" width="8" height="8" rx="2"/><rect x="13" y="3" width="8" height="8" rx="2"/><rect x="3" y="13" width="8" height="8" rx="2"/><rect x="13" y="13" width="8" height="8" rx="2"/>',
  wallet: '<rect x="3" y="5" width="18" height="15" rx="3"/><path d="M3 9h18m-5 5h5"/>',
  transfer: '<path d="M3 8h17l-4-4m4 4-4 4M21 16H4l4-4m-4 4 4 4"/>',
  target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
  budget: '<rect x="3" y="4" width="18" height="16" rx="3"/><path d="M7 15v-4m5 4V8m5 7v-6"/>',
  insights: '<path d="M4 19V5m0 14h16M7 14l4-5 4 3 5-7"/>',
  settings: '<path d="M12 3l2 3 4 1 2 4-2 4-4 2-2 4-3-3-4-2-2-4 2-4 4-2z"/><circle cx="12" cy="12" r="3"/>',
  brand: '<path d="M4 17l5-9 4 6 4-9 4 12"/><path d="M4 20h17"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l2 2m10 10 2 2M19 5l-2 2M7 17l-2 2"/>',
  moon: '<path d="M20 15A9 9 0 0 1 9 4a9 9 0 1 0 11 11z"/>',
  menu: '<path d="M3 6h18M3 12h18M3 18h18"/>',
  plus: '<path d="M12 4v16M4 12h16"/>',
  arrowUp: '<path d="M7 17L17 7M8 7h9v9"/>',
  arrowDown: '<path d="M17 7L7 17m0-9v9h9"/>',
  shield: '<path d="M12 3l8 3v6c0 5-4 8-8 10-4-2-8-5-8-10V6z"/><path d="M8 12l3 3 5-6"/>'
};
export function icon(name, size = 20) {
  return '<svg aria-hidden="true" width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">'+(paths[name] || '')+'</svg>';
}
export const navIcons = ['overview','wallet','transfer','target','budget','insights','settings','bell'];
