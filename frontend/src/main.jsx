import React from 'react'
import {createRoot} from 'react-dom/client'
import './index.css'
import App from './App'
import './i18n/i18n'; // 初始化国际化

const container = document.getElementById('root')

const root = createRoot(container)

root.render(
    <React.StrictMode>
        <App/>
    </React.StrictMode>
)
