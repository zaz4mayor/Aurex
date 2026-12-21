export const defaultWalletColor = '#eab62b';
const oldColors = { green:'#24966b', amber:'#eab62b', blue:'#3978ef', purple:'#9063d2' };
export function walletColor(value) {
  if (typeof value !== 'string') return defaultWalletColor;
  if (/^#[0-9a-f]{6}$/i.test(value)) return value;
  return oldColors[value] || defaultWalletColor;
}
export function walletInk(value) {
  const hex=walletColor(value).slice(1);
  const rgb=[0,2,4].map(i=>parseInt(hex.slice(i,i+2),16)/255)
    .map(c=>c<=0.04045?c/12.92:((c+0.055)/1.055)**2.4);
  const luminance=0.2126*rgb[0]+0.7152*rgb[1]+0.0722*rgb[2];
  return luminance>0.179 ? '#18202b' : '#ffffff';
}
