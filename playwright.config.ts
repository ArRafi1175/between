import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: './tests',
  use: {baseURL:'http://127.0.0.1:3010',channel:process.env.BETWEEN_BROWSER||undefined},
  webServer:{command:'npm start',url:'http://127.0.0.1:3010',reuseExistingServer:true},
})
