import { m } from '../../../lib/motion';
import BillCard from './BillCard';
import Copy from './Copy';
import { stagger } from './stagger';

export default function SceneArrival() {
  return (
    <>
      <m.div initial={{ opacity: 0, y: -24 }} animate={{ opacity: 1, y: 0 }} transition={stagger(0)}>
        <BillCard />
      </m.div>
      <Copy title="A new bill arrives." body="Your agent picks it up the moment it lands — no forwarding, no typing." />
    </>
  );
}
