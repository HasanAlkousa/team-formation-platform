// What an interest's status means, written from the point of view of the person looking at it.
// side is 'owner' (the idea owner) or 'collaborator'.
const TEXT = {
  owner: {
    waiting_for_owner: 'Wants to join, waiting for your answer',
    waiting_for_collaborator: 'You are interested, waiting for their answer',
    mutual: 'Mutual interest, you can message',
    declined: 'Declined',
  },
  collaborator: {
    waiting_for_owner: 'You are interested, waiting for the idea owner',
    waiting_for_collaborator: 'The idea owner is interested in you',
    mutual: 'Mutual interest, you can message',
    declined: 'Declined',
  },
};

export function statusText(status, side, inTeam = false) {
  if (inTeam) return 'In the team';
  return TEXT[side][status] ?? '';
}

// True when it is this side's turn to say yes (or to say yes again after a decline).
export function canSayYes(interest, side) {
  if (!interest) return true;
  if (interest.status === 'declined') return true;
  return side === 'owner' ? interest.status === 'waiting_for_owner' : interest.status === 'waiting_for_collaborator';
}

// "Decline" when the other side asked; "Withdraw" when it was this side's own interest that is pending.
export function declineLabel(interest, side) {
  const mine = side === 'owner' ? 'waiting_for_collaborator' : 'waiting_for_owner';
  return interest.status === mine ? 'Withdraw my interest' : 'Decline';
}
