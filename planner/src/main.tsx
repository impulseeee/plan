import {createRoot} from 'react-dom/client'
import './styles.css'
import App from './App'

createRoot(document.getElementById('root')!).render(<App/>)
if(import.meta.env.PROD && 'serviceWorker' in navigator && !window.ShiguangAndroid) {
  navigator.serviceWorker.register('./sw.js').catch(()=>{ /* App remains usable online. */ })
}
