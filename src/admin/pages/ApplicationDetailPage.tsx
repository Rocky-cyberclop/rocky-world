import { ApplicationDetailView } from '../components/ApplicationDetailView';

/** Full-page version (#/app/12), e.g. after saving the edit form. */
export function ApplicationDetailPage({ id }: { id: number }) {
  return (
    <div className="page">
      <ApplicationDetailView id={id} />
    </div>
  );
}
