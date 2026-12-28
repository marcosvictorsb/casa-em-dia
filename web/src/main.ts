import '@fontsource/instrument-sans/latin-400.css'
import '@fontsource/instrument-sans/latin-500.css'
import '@fontsource/instrument-sans/latin-600.css'
import '@fontsource/instrument-sans/latin-700.css'
import '@fontsource/wix-madefor-display/latin-600.css'
import '@fontsource/wix-madefor-display/latin-700.css'
import { createPinia } from 'pinia'
import { createApp } from 'vue'
import App from './App.vue'
import { router } from './router'
import './estilo.css'

createApp(App).use(createPinia()).use(router).mount('#app')
