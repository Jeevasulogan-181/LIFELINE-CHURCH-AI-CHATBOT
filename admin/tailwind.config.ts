import path from 'path'
import base from '../tailwind.config'

export default {
  ...base,
  content: [
    path.join(__dirname, 'index.html'),
    path.join(__dirname, 'src/**/*.{ts,tsx}'),
    path.join(__dirname, '../src/components/**/*.{ts,tsx}'),
  ],
}
