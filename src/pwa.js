let installPrompt=null;
window.addEventListener('beforeinstallprompt', event=>{
  event.preventDefault();
  installPrompt=event;
});
window.addEventListener('appinstalled',()=>{ installPrompt=null; });

export async function installAurex() {
  if (!installPrompt) return false;
  const prompt=installPrompt;
  installPrompt=null;
  await prompt.prompt();
  await prompt.userChoice;
  return true;
}

if (import.meta.env.PROD && 'serviceWorker' in navigator && window.isSecureContext) {
  window.addEventListener('load',()=>{
    navigator.serviceWorker.register(new URL('sw.js',document.baseURI)).catch(error=>console.warn('Offline setup failed:',error));
  });
}
