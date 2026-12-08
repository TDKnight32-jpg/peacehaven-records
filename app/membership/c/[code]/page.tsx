import { findCard, isActive, type MemberCard } from "@/lib/member-cards";

// Every view is checked against the live sheet (cached for 60s at most in
// lib/member-cards.ts), so never prerender or cache the page itself.
export const dynamic = "force-dynamic";

const SEASON = "2026/27";
const VALID_FROM = "April 2026";

function ukNow() {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/London",
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date());
}

function longDate(card: MemberCard) {
  if (!card.expires) return card.expiresRaw || "—";
  return new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", day: "numeric", month: "long", year: "numeric" }).format(
    card.expires,
  );
}

function pillText(card: MemberCard, active: boolean) {
  if (active) return "First Claim";
  if (card.status === "Second claim") return "Second Claim";
  if (card.status === "Left") return "Left";
  return "Expired";
}

function TrackLogo() {
  return (
    <svg viewBox="0 0 52 38" aria-hidden="true">
      <rect x="2" y="2" width="48" height="34" rx="17" fill="none" stroke="#fff" strokeWidth="3" />
      <rect x="8" y="8" width="36" height="22" rx="11" fill="none" stroke="rgba(255,255,255,.55)" strokeWidth="1.5" />
      <text x="26" y="25" textAnchor="middle" fontFamily="var(--display)" fontWeight="800" fontSize="15" fill="#fff">
        P
      </text>
    </svg>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <main className="wrap">
      <div className="topline">
        <span className="kicker">Member Card</span>
        <span className="season">Season {SEASON}</span>
      </div>
      {children}
    </main>
  );
}

export default async function MemberCardPage({ params }: PageProps<"/membership/c/[code]">) {
  const { code } = await params;
  const card = await findCard(code);

  if (!card) {
    return (
      <Shell>
        <div className="notfound">
          <h1>Card not found</h1>
          <p>Please contact the club.</p>
        </div>
      </Shell>
    );
  }

  const active = isActive(card);

  return (
    <Shell>
      <article className={`card${active ? "" : " expired"}`} aria-label={`Member card for ${card.name}`}>
        <header className="band">
          <TrackLogo />
          <div>
            <div className="club">Peacehaven Run Club</div>
            <div className="sub">REGISTRATION CARD</div>
          </div>
        </header>

        <div className="body">
          <div className="photo">
            {card.photoId ? (
              // Served through our own route so the Drive file stays private.
              // eslint-disable-next-line @next/next/no-img-element
              <img src={`/membership/api/member-card/photo/${encodeURIComponent(card.code)}`} alt={card.name} />
            ) : (
              <span>No photo</span>
            )}
          </div>
          <div className="fields">
            <div>
              <div className="label">Name</div>
              <div className="value">{card.name}</div>
            </div>
            <div>
              <div className="label">EA URN</div>
              <div className="value">{card.urn || "—"}</div>
            </div>
            <div>
              <div className="label">Membership</div>
              <span className="pill">{pillText(card, active)}</span>
            </div>
          </div>
        </div>

        <div className="dates">
          <div>
            <div className="label">Valid from</div>
            <div className="value">{VALID_FROM}</div>
          </div>
          <div>
            <div className="label">Expires</div>
            <div className="value">{longDate(card)}</div>
          </div>
        </div>

        <div className="status" role="status">
          {active ? (
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <circle cx="12" cy="12" r="11" fill="rgba(255,255,255,.2)" />
              <path d="M7 12.5l3.2 3.2L17 9" fill="none" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          ) : (
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <circle cx="12" cy="12" r="11" fill="rgba(255,255,255,.2)" />
              <path d="M8 8l8 8M16 8l-8 8" fill="none" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" />
            </svg>
          )}
          {active ? "Active first-claim member" : "Not an active first-claim member"}
        </div>

        {!active && (
          <div className="stamp" aria-hidden="true">
            EXPIRED
          </div>
        )}
      </article>

      <div className={`checked${active ? "" : " bad"}`}>
        <span className="dot" aria-hidden="true" />
        <span>
          Checked live against the club&apos;s member list · <b>{ukNow()}</b>
        </span>
      </div>

      <p className="small">
        Show this card at partner venues to claim Peacehaven Run Club first-claim member offers. Valid for the named
        member only. This is a club card, not an England Athletics document.
      </p>

      <p className="hint">Tap Share, then Add to Home Screen to keep it handy</p>
    </Shell>
  );
}
