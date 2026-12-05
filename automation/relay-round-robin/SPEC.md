# Relay: Leads ka auto-assign (Round robin)

Har nayi lead apne aap baari-baari se team ke kisi ek employee ko milti hai.
Har client (workspace) ka apna alag round robin chalta hai.

## Client admin ki setting (Settings → Team → Auto-assign)
- **Auto-assign ON/OFF** (default OFF)
- Har employee ke aage tick: **"Leads lega"**. Chhutti ho to tick hata do, us din usko lead nahi jayegi.
- **Purana customer usi employee ko** (default ON): customer dobara aaye aur uska purana employee abhi bhi active ho, to lead usi ko jaati hai.

## Kab chalega
- Nayi conversation bane (WhatsApp ka pehla message, Meta lead form, website chat)
- **aur** woh abhi kisi ko assign nahi hui ho.
Haath se assign ki gayi lead ko yeh kabhi nahi badalta.

## Baari kaise tay hoti hai
- Har employee ke record mein `last_assigned_at` (aakhri lead kab mili) rakha jata hai.
- Nayi lead us employee ko milti hai jiska `last_assigned_at` sabse purana hai. Jisne abhi tak koi lead nahi li, woh sabse pehle.
- Isse naya employee jodna, hatana ya chhutti, sab apne aap sahi chalta hai. Alag se "agla kaun" counter nahi rakhna padta.
- Do leads ek saath aayen to bhi dono ek hi employee ko na jaayen, isliye chunav ek DB transaction ke andar row lock ke saath hota hai.

## Database (Postgres example)
```sql
ALTER TABLE workspaces    ADD COLUMN auto_assign_enabled boolean NOT NULL DEFAULT false,
                          ADD COLUMN auto_assign_sticky  boolean NOT NULL DEFAULT true;
ALTER TABLE team_members  ADD COLUMN takes_leads      boolean NOT NULL DEFAULT true,
                          ADD COLUMN last_assigned_at timestamptz;
CREATE INDEX ON team_members (workspace_id, last_assigned_at NULLS FIRST, id)
  WHERE takes_leads AND active;
```

Employee chunne ki query (ek transaction mein):
```sql
UPDATE team_members SET last_assigned_at = now()
WHERE id = (
  SELECT id FROM team_members
  WHERE workspace_id = $1 AND active AND takes_leads
  ORDER BY last_assigned_at NULLS FIRST, id
  LIMIT 1
  FOR UPDATE SKIP LOCKED
)
RETURNING id;

UPDATE conversations SET assignee_id = $member, assigned_at = now(), assigned_by = 'auto'
WHERE id = $conv AND assignee_id IS NULL;   -- haath wali assignment safe
```

## Baaki zaroori cheezein
- Assign hote hi employee ko notification (app + WhatsApp/email, jo Relay mein ho).
- Activity log: "Auto-assigned to Priya (round robin)".
- Employee (agent role) ko sirf apni assigned chats dikhen. Admin ko sab dikhe.
- Koi employee "Leads lega" par nahi hai, to lead unassigned rahegi aur admin ko alert jayega.
- Report: har employee ko kitni leads mili, kitni Qualified hui.

Reference logic aur test: `roundRobin.js`, `roundRobin.test.js` (`node roundRobin.test.js`).
