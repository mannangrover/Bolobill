// Maps the staged submission phase (0..3, or -1 for idle) plus the graph
// result onto a per-agent display status for <AgentWorkspace>.
//   i = 0 extraction, 1 fraud/policy, 2 payment
export function agentStatus(i, phase, graph) {
  if (phase === -1) return 'idle';
  if (phase === 3) {
    if (i === 0) return graph?.final_bill_status === 'NEEDS_CORRECTION' ? 'flagged' : 'done';
    if (i === 1) {
      if (graph?.status === 'paused_for_approval') return 'flagged';
      if (graph?.final_bill_status === 'NEEDS_CORRECTION') return 'skipped';
      return 'done';
    }
    if (graph?.status === 'paused_for_approval') return 'waiting';
    if (graph?.final_bill_status === 'NEEDS_CORRECTION') return 'skipped';
    if (graph?.final_bill_status === 'FAILED') return 'failed';
    return 'done';
  }
  if (i < phase) return 'done';
  if (i === phase) return 'active';
  return 'idle';
}
