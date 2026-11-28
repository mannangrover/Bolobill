import { useApprovals } from '../context/ApprovalsContext';
import ApprovalCard from './ApprovalCard';
import Dialog from './ui/Dialog';
import Button from './ui/Button';

export default function ApprovalModal({ onDecided }) {
  const { modalOpen, modalItems, dismiss } = useApprovals();

  return (
    <Dialog
      open={modalOpen}
      onClose={dismiss}
      title="Approvals waiting on you"
      description="BoloBill paused these bills for your decision before paying them."
      footer={
        <Button variant="secondary" onClick={dismiss}>
          Decide Later
        </Button>
      }
    >
      <ul className="space-y-3">
        {modalItems.map((a) => (
          <li key={a.id}>
            <ApprovalCard approval={a} onDecided={onDecided} />
          </li>
        ))}
      </ul>
    </Dialog>
  );
}
