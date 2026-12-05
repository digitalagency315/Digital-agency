/**
 * Relay round robin: kisi bhi DB ke saath chalne wala reference logic.
 * Asli Relay mein yahi kaam SPEC.md wali SQL (transaction + row lock) karegi.
 */
function pickAssignee(workspace, members, contact, now) {
  if (!workspace.auto_assign_enabled) return null;
  const eligible = members.filter(m => m.active && m.takes_leads);
  if (!eligible.length) return null;

  // Purana customer: usi employee ko, agar woh abhi bhi leads le raha hai
  if (workspace.auto_assign_sticky && contact && contact.last_assignee_id) {
    const prev = eligible.find(m => m.id === contact.last_assignee_id);
    if (prev) return prev;
  }

  // Jiska last_assigned_at sabse purana (ya kabhi nahi mila) -> uski baari
  eligible.sort((a, b) => {
    const ta = a.last_assigned_at ? +a.last_assigned_at : -Infinity;
    const tb = b.last_assigned_at ? +b.last_assigned_at : -Infinity;
    return ta !== tb ? ta - tb : String(a.id).localeCompare(String(b.id));
  });
  const chosen = eligible[0];
  chosen.last_assigned_at = now || new Date();
  return chosen;
}

/** Nayi conversation pe chalao. Pehle se assigned ho to kuch nahi badalta. */
function autoAssign(conversation, workspace, members, contact, now) {
  if (conversation.assignee_id) return null;
  const m = pickAssignee(workspace, members, contact, now);
  if (!m) return null;
  conversation.assignee_id = m.id;
  conversation.assigned_by = 'auto';
  return m;
}

module.exports = { pickAssignee, autoAssign };
