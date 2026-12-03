import { Route, Routes } from 'react-router-dom';
import { ConceptA, ConceptB, ConceptC } from './Concepts';
import { ConceptD } from './v2/ConceptD';
import { ConceptE } from './v2/ConceptE';

export default function ConceptRoutes() {
  return (
    <Routes>
      <Route path="a" element={<ConceptA screen="landing" />} />
      <Route path="a/waiting" element={<ConceptA screen="waiting" />} />
      <Route path="b" element={<ConceptB screen="landing" />} />
      <Route path="b/waiting" element={<ConceptB screen="waiting" />} />
      <Route path="c" element={<ConceptC screen="landing" />} />
      <Route path="c/waiting" element={<ConceptC screen="waiting" />} />
      <Route path="d" element={<ConceptD screen="landing" />} />
      <Route path="d/waiting" element={<ConceptD screen="waiting" />} />
      <Route path="d/reveal" element={<ConceptD screen="reveal" />} />
      <Route path="e" element={<ConceptE screen="landing" />} />
      <Route path="e/waiting" element={<ConceptE screen="waiting" />} />
      <Route path="e/reveal" element={<ConceptE screen="reveal" />} />
    </Routes>
  );
}
