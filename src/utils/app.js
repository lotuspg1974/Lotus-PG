// Inside the Android app the website runs in a WebView, which cannot download or open tabs by itself.
export const inApp = () => Boolean(window.LotusApp)
export const sendToApp = (name, data) => window.LotusApp.postMessage(JSON.stringify({ name, data }))
export const openLink = (url) => (inApp() ? window.location.assign(url) : window.open(url, '_blank', 'noopener'))
