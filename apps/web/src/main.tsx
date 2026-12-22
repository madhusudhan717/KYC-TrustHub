import React from 'react';
import { createRoot } from 'react-dom/client';
// Phase 1 embeds the dependency-free, testable design preview.
// Phase 2 replaces it with authenticated React route components backed by the API.
function App() {
  return <iframe title="KYC TrustHub Phase 1 demo" src={import.meta.env.BASE_URL + 'preview.html'} style={{width:'100%',height:'100dvh',border:0,display:'block'}} />;
}
createRoot(document.getElementById('root')!).render(<React.StrictMode><App /></React.StrictMode>);
