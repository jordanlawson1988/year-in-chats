import type { CSSProperties, ReactNode } from "react";
import type { Story } from "@/lib/story";

export type Color = "ink" | "tomato" | "cobalt" | "sun" | "pine" | "pink" | "bone";

/** Whether the chrome over a card (progress bars, buttons) should be light or dark. */
export const TONE: Record<Color, "dark" | "light"> = {
  ink: "dark",
  tomato: "light",
  cobalt: "dark",
  sun: "light",
  pine: "dark",
  pink: "light",
  bone: "light",
};

/** The color of each AI's button on the home screen, by its place in `AIS`. */
const PICK: Color[] = ["tomato", "sun", "pink", "bone", "tomato", "pink", "sun"];
export const pickColor = (k: number): Color => PICK[((k % PICK.length) + PICK.length) % PICK.length];

export type CardSpec ={ id: string; color: Color; label: string; body: ReactNode };

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const STORY_COLORS: Color[] = ["pine", "pink", "ink", "cobalt", "sun"];
const SPARE: Color[] = ["pine", "pink", "cobalt", "sun", "bone", "tomato"];

const fmt = (n: number) => n.toLocaleString("en-US");
const hour = (h: number) => `${h % 12 || 12} ${h < 12 ? "AM" : "PM"}`;
const step = (i: number) => ({ "--i": i }) as CSSProperties;

type Tag = "h2" | "p" | "li" | "span" | "dt" | "dd" | "b";

/**
 * Text the visitor can edit. The deck switches `contenteditable` on for every
 * [data-e] node when "Edit text" is on, so edits happen in place on the card.
 * The deck saves each edit by the node's position on its card, so one T must
 * not sit inside another.
 */
export function T({ as: As = "p", className, i, children }: { as?: Tag; className?: string; i?: number; children: ReactNode }) {
  return (
    <As data-e="" className={className} style={i === undefined ? undefined : step(i)}>
      {children}
    </As>
  );
}

function Bars({ values, labels }: { values: number[]; labels: string[] }) {
  const max = Math.max(...values, 1);
  const peak = values.indexOf(Math.max(...values));
  return (
    <div
      className="bars r"
      role="img"
      aria-label={labels.map((l, k) => `${l} ${values[k]}`).join(", ")}
      style={{ "--i": 2, gridTemplateColumns: `repeat(${values.length}, 1fr)` } as CSSProperties}
    >
      {values.map((v, k) => (
        <div key={k} className={k === peak ? "peak" : undefined}>
          <span>{v}</span>
          <em style={{ "--v": (v / max).toFixed(3) } as CSSProperties} />
          <span>{labels[k]}</span>
        </div>
      ))}
    </div>
  );
}

/** Build the cards a story can support. A card only exists when its data does. */
export function buildCards(story: Story, sample: boolean): CardSpec[] {
  const out: CardSpec[] = [];
  const { ai, year, totals, months, weekdays, hours } = story;
  const yy = String(year);

  out.push({
    id: "cover",
    color: "ink",
    label: "Cover",
    body: (
      <>
        <div className="yr r" aria-hidden="true">
          <span>{yy.slice(0, 2)}</span>
          <span>{yy.slice(2)}</span>
        </div>
        <T as="h2" className="h r" i={1}>{`${story.name ? `${story.name}, here's` : "Here's"} your year with ${ai}.`}</T>
        <T className="p r" i={2}>{totals?.chats ? `${fmt(totals.chats)} chats in ${year}.` : `A look back at ${year}.`}</T>
        {sample && (
          <p className="note r" style={step(3)}>
            Sample story, not a real person.
          </p>
        )}
      </>
    ),
  });

  if (totals?.chats) {
    const tiles: { big: string; small: string }[] = [];
    if (totals.activeDays)
      tiles.push({ big: fmt(totals.activeDays), small: `days with at least one chat${totals.daysInYear ? `, out of ${totals.daysInYear}` : ""}` });
    if (totals.streak)
      tiles.push({
        big: fmt(totals.streak),
        small: totals.streakFrom && totals.streakTo ? `days in a row, ${totals.streakFrom} to ${totals.streakTo}` : "days in a row at your best",
      });
    if (totals.busiestCount)
      tiles.push({ big: fmt(totals.busiestCount), small: `chats on your biggest day${totals.busiestDay ? `, ${totals.busiestDay}` : ""}` });
    if (totals.messages) tiles.push({ big: fmt(totals.messages), small: "messages you sent" });
    out.push({
      id: "total",
      color: "tomato",
      label: "Total chats",
      body: (
        <>
          <T className="big r">{fmt(totals.chats)}</T>
          <T as="h2" className="h r" i={1}>{`chats with ${ai} in ${year}.`}</T>
          {tiles.length > 0 && (
            <ul className="tiles r" style={step(2)}>
              {tiles.map((t, k) => (
                <li key={k}>
                  <T as="b">{t.big}</T>
                  <T as="span">{t.small}</T>
                </li>
              ))}
            </ul>
          )}
        </>
      ),
    });
  }

  if (months) {
    const live = months.map((v, k) => ({ v, k })).filter((m) => m.v > 0);
    const hi = [...live].sort((a, b) => b.v - a.v)[0];
    const lo = [...live].sort((a, b) => a.v - b.v)[0];
    out.push({
      id: "months",
      color: "cobalt",
      label: "Month by month",
      body: (
        <>
          <T as="h2" className="h r">
            Your year, month by month.
          </T>
          <div className="vs r" style={step(1)}>
            <div>
              <b>{hi.v}</b>
              <span>{`chats in ${MONTHS[hi.k]}, your biggest month`}</span>
            </div>
            {live.length > 1 && (
              <div>
                <b>{lo.v}</b>
                <span>{`in ${MONTHS[lo.k]}, your quietest`}</span>
              </div>
            )}
          </div>
          <Bars values={months} labels={["J", "F", "M", "A", "M", "J", "J", "A", "S", "O", "N", "D"]} />
        </>
      ),
    });
  }

  const topics = story.topics ?? [];
  if (topics.length >= 2) {
    const counted = topics.every((t) => typeof t.n === "number");
    const named = topics.filter((t) => !/^everything else$/i.test(t.label));
    const lead = [...named].sort((a, b) => (b.n ?? 0) - (a.n ?? 0))[0];
    const max = Math.max(...topics.map((t) => t.n ?? 0), 1);
    out.push({
      id: "topics",
      color: "sun",
      label: "Topics",
      body: (
        <>
          <T as="h2" className="h r">{counted && lead ? `${lead.label} led the year.` : "What you talked about."}</T>
          {counted ? (
            <ul className="rows">
              {topics.map((t, k) => (
                <li key={k} className="r" style={{ "--i": k + 1, "--v": ((t.n ?? 0) / max).toFixed(3) } as CSSProperties}>
                  <T as="span">{t.label}</T>
                  <b>{t.n}</b>
                  <i />
                </li>
              ))}
            </ul>
          ) : (
            <ul className="ruled">
              {topics.map((t, k) => (
                <T as="li" key={k} className="r" i={k + 1}>
                  {t.label}
                </T>
              ))}
            </ul>
          )}
        </>
      ),
    });
  }

  const phases = story.phases ?? [];
  if (phases.length >= 2) {
    out.push({
      id: "phases",
      color: "bone",
      label: "Phases of the year",
      body: (
        <>
          <T as="h2" className="h r">
            The year in phases.
          </T>
          <dl className="phases">
            {phases.map((p, k) => (
              <div key={k} className="r" style={step(k + 1)}>
                <T as="dt">{p.when}</T>
                <T as="dd">{p.what}</T>
              </div>
            ))}
          </dl>
        </>
      ),
    });
  }

  (story.stories ?? []).forEach((s, k) => {
    const lines = s.lines.map((l, j) => (
      <T as="li" key={j} className="r" i={j + 1}>
        {l}
      </T>
    ));
    out.push({
      id: `story-${k}`,
      color: STORY_COLORS[k % STORY_COLORS.length],
      label: s.title,
      body: s.big ? (
        <>
          <div className="bib r">
            <T as="b">{s.big}</T>
            <T as="span">{s.title}</T>
          </div>
          {lines.length > 0 && <ul className="ruled">{lines}</ul>}
        </>
      ) : (
        <>
          <T as="h2" className="h pop r">
            {s.title}
          </T>
          {lines.length > 0 && <ul className={k % 2 ? "blocks" : "ruled"}>{lines}</ul>}
        </>
      ),
    });
  });

  const curveballs = story.curveballs ?? [];
  if (curveballs.length >= 2) {
    out.push({
      id: "curveballs",
      color: "cobalt",
      label: "Curveballs",
      body: (
        <>
          <T as="h2" className="h r">
            Some chats came out of nowhere.
          </T>
          <ul className="chips">
            {curveballs.map((c, k) => (
              <T as="li" key={k} className="r" i={k + 1}>
                {c}
              </T>
            ))}
          </ul>
        </>
      ),
    });
  }

  if (story.phrase) {
    out.push({
      id: "phrase",
      color: "sun",
      label: "A phrase you use",
      body: (
        <>
          <p className="note r">You typed this a lot</p>
          <T as="h2" className="quote r" i={1}>{`“${story.phrase.text}”`}</T>
          {story.phrase.note && (
            <T className="p r" i={2}>
              {story.phrase.note}
            </T>
          )}
        </>
      ),
    });
  }

  if (weekdays || hours) {
    const peakH = hours ? hours.indexOf(Math.max(...hours)) : -1;
    const peakD = weekdays ? weekdays.indexOf(Math.max(...weekdays)) : -1;
    const hmax = hours ? Math.max(...hours, 1) : 1;
    out.push({
      id: "clock",
      color: "bone",
      label: "When you chat",
      body: (
        <>
          <T as="h2" className="h r">{hours ? `${hour(peakH)} is your hour.` : `${DAYS[peakD]} is your day.`}</T>
          {hours && weekdays && <T className="p r" i={1}>{`${DAYS[peakD]} was your busiest day of the week.`}</T>}
          {weekdays && <Bars values={weekdays} labels={["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]} />}
          {hours && (
            <div className="hours r" style={step(3)} role="img" aria-label={`Chats by hour of day, busiest at ${hour(peakH)}`}>
              {hours.map((v, k) => (
                <i key={k} style={{ "--v": (v / hmax).toFixed(3) } as CSSProperties} />
              ))}
              <span style={{ gridColumn: "1 / 7" }}>12a</span>
              <span style={{ gridColumn: "7 / 13" }}>6a</span>
              <span style={{ gridColumn: "13 / 19" }}>12p</span>
              <span style={{ gridColumn: "19 / 25" }}>6p</span>
            </div>
          )}
        </>
      ),
    });
  }

  if (story.type) {
    const words = story.type.name.split(/\s+/);
    const last = words.pop();
    out.push({
      id: "type",
      color: "tomato",
      label: "Your type",
      body: (
        <>
          <p className="note r">{`Your ${year} type`}</p>
          <h2 className="type r" style={step(1)}>
            {words.length > 0 && <T as="span">{words.join(" ")}</T>} <T as="b">{last}</T>
          </h2>
          {story.type.why && (
            <T className="p r" i={2}>
              {story.type.why}
            </T>
          )}
        </>
      ),
    });
  }

  // No two neighbours in the same color.
  for (let k = 1; k < out.length; k++) {
    if (out[k].color !== out[k - 1].color) continue;
    const swap = SPARE.find((c) => c !== out[k - 1].color && c !== out[k + 1]?.color);
    if (swap) out[k].color = swap;
  }
  return out;
}
