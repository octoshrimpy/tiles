fetch('config.json')
  .then(response => response.json())
  .then(config => {
    document.querySelector('#version').textContent = `v${config.version}`
  })
  .catch(() => {})
