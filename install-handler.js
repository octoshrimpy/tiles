let deferredInstallPrompt
const downloadPrompt = document.querySelector('.downloadPrompt')

window.addEventListener('beforeinstallprompt', event => {
  event.preventDefault()
  deferredInstallPrompt = event
  downloadPrompt.style.visibility = 'visible'
})

downloadPrompt.addEventListener('click', async () => {
  if (!deferredInstallPrompt) return

  deferredInstallPrompt.prompt()
  await deferredInstallPrompt.userChoice
  deferredInstallPrompt = null
  downloadPrompt.style.visibility = 'hidden'
})
