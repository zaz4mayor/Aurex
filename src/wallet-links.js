const defaults = {
  gopay: 'https://app.gopay.co.id/',
  shopeepay: 'shopeepayid://',
  ovo: 'https://ovo.id/'
};

// Allow web links and the documented ShopeePay Indonesia app scheme.
export function safeWalletLink(value) {
  if (typeof value !== 'string' || !value.trim()) return '';
  try {
    const url=new URL(value.trim());
    if (url.username || url.password) return '';
    if (url.protocol==='https:' && url.hostname) return url.href;
    if (url.protocol==='shopeepayid:') return value.trim();
  } catch {}
  return '';
}
export function walletLaunch(wallet) {
  const custom=safeWalletLink(wallet.appLink);
  if (custom) return {url:custom,label:'Open wallet link'};
  const key=String(wallet.name || '').toLowerCase().replace(/\s+/g,'');
  if (!defaults[key]) return null;
  return {url:defaults[key],label:key==='ovo'?'Visit OVO website':'Open '+(key==='gopay'?'GoPay':'ShopeePay')};
}
