/**
 * EmptyState - clean placeholder when a list has no items yet,
 * with thin outline icon and clear action.
 */
import { IconTrain } from '../Icons';
import './EmptyState.css';

export default function EmptyState({ icon, title, message, action }) {
  const renderedIcon = icon || <IconTrain size={44} />;
  return (
    <div className="empty-state">
      <span className="empty-icon" aria-hidden="true">{renderedIcon}</span>
      <h2 className="empty-title">{title}</h2>
      {message && <p className="empty-message">{message}</p>}
      {action && <div className="empty-action">{action}</div>}
    </div>
  );
}
