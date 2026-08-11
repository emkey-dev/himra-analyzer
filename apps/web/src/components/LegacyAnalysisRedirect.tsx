import { Navigate, useParams } from 'react-router-dom';

export function LegacyAnalysisRedirect() {
  const { id } = useParams();
  return <Navigate to={id ? `/app/analyses/${id}` : '/app/tracks'} replace />;
}
