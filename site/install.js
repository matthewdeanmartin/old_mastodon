const installArea = document.querySelector('#install-app');
const installButton = document.querySelector('#install-prompt');
const installHelp = document.querySelector('#install-help');
let pendingInstall;

installArea.hidden = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;

window.addEventListener('beforeinstallprompt', event => {
  event.preventDefault();
  pendingInstall = event;
  installButton.hidden = false;
  installHelp.hidden = true;
});

installButton.addEventListener('click', async () => {
  const prompt = pendingInstall;
  if (!prompt) return;
  pendingInstall = null;
  installButton.hidden = true;
  installHelp.hidden = false;
  try {
    await prompt.prompt();
  } catch {
    installHelp.open = true;
  }
});

window.addEventListener('appinstalled', () => {
  pendingInstall = null;
  installArea.hidden = true;
});
