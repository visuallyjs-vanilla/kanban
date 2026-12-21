import './index.css'
import { append } from './dom'
import App from './App'

const root = document.getElementById('root')!
append(root, App({ url: '/dataset.json' }))
