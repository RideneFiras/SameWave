import { Route, Routes } from 'react-router-dom';
import { ConceptA, ConceptB, ConceptC } from './Concepts';

export default function ConceptRoutes() {
  return (
    <Routes>
      <Route path="a" element={<ConceptA screen="landing" />} />
      <Route path="a/waiting" element={<ConceptA screen="waiting" />} />
      <Route path="b" element={<ConceptB screen="landing" />} />
      <Route path="b/waiting" element={<ConceptB screen="waiting" />} />
      <Route path="c" element={<ConceptC screen="landing" />} />
      <Route path="c/waiting" element={<ConceptC screen="waiting" />} />
    </Routes>
  );
}
