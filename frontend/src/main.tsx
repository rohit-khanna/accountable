import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { createBrowserRouter, RouterProvider } from 'react-router'
import App from './App'
import { onSignedOut, startSession } from './lib/session'
import { startTheme } from './lib/theme'
import './styles/brand.css'
// Last, so its rules win over the desktop ones.
import './styles/narrow.css'

const queryClient = new QueryClient({
  defaultOptions: { queries: { refetchOnWindowFocus: false } },
})

startTheme()

// The next person to sign in on this browser must not see what the last one loaded.
onSignedOut(() => queryClient.clear())

const rootElement = document.getElementById('root')
if (!rootElement) throw new Error('index.html has no #root element')

// Read the saved sign-in first, so a reload never shows the sign-in screen for a moment.
await startSession()

// A data router, so a page can ask before it is left with unsaved changes. App draws the routes itself.
const router = createBrowserRouter([{ path: '*', Component: App }])

createRoot(rootElement).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  </StrictMode>,
)
