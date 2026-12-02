import { lazy, Suspense } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';

const ConceptRoutes = import.meta.env.DEV ? lazy(() => import('./concepts/ConceptRoutes')) : null;

const OcrHarness = import.meta.env.DEV ? lazy(() => import("./dev/OcrHarness")) : null;

export function App() {
  return (
    <BrowserRouter>
      <Suspense fallback={null}>
        <Routes>
          {ConceptRoutes ? <Route path="/concepts/*" element={<ConceptRoutes />} /> : null}
          {OcrHarness ? <Route path="/dev/ocr" element={<OcrHarness />} /> : null}
          <Route path="*" element={<p>Samewave</p>} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  );
}
