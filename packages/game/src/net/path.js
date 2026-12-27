// Detects whether a WebRTC peer connection is direct or relayed via TURN.

export async function detectPath(pc) {
  const stats = await pc.getStats();
  let selectedPair = null;
  for (const report of stats.values()) {
    if (report.type === 'transport' && report.selectedCandidatePairId) {
      selectedPair = stats.get(report.selectedCandidatePairId) ?? null;
      break;
    }
  }

  // Safari may omit selectedCandidatePairId on transport stats; fall back to the nominated pair.
  if (!selectedPair) {
    for (const report of stats.values()) {
      if (report.type === 'candidate-pair' && report.state === 'succeeded' && (report.nominated || report.selected)) {
        selectedPair = report;
        break;
      }
    }
  }

  if (!selectedPair) return null;
  const local = stats.get(selectedPair.localCandidateId);
  const remote = stats.get(selectedPair.remoteCandidateId);
  if (local?.candidateType === 'relay' || remote?.candidateType === 'relay') return 'relayed';
  return 'direct';
}
