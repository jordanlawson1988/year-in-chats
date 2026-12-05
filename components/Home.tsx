import { AIS, type Ai } from "@/lib/prompt";

type Props = {
  name: string;
  onName: (value: string) => void;
  onPick: (ai: Ai) => void;
  onSample: () => void;
  onHave: () => void;
};

export default function Home({ name, onName, onPick, onSample, onHave }: Props) {
  return (
    <div className="phone">
      <section className="setup">
        <p className="wm">
          Year in Chats <b>beta</b>
        </p>
        <h1 className="h">Your year with AI, as a story you can post.</h1>
        <p className="p">
          Pick your AI. It writes the story from its own history of your chats, and this page turns it into cards for Instagram. Nothing is
          stored on a server.
        </p>
        <label className="field" htmlFor="who">
          First name for the cover, if you want one
          <input id="who" type="text" autoComplete="given-name" maxLength={24} value={name} onChange={(e) => onName(e.target.value)} />
        </label>
        <div className="ais">
          {AIS.map((ai, k) => (
            <button key={ai.id} type="button" className={`pick c${k}`} onClick={() => onPick(ai)}>
              {`Use ${ai.name}`}
            </button>
          ))}
        </div>
        <button type="button" className="ghost" onClick={onSample}>
          See a sample first
        </button>
        <button type="button" className="link" onClick={onHave}>
          I already have my story
        </button>
        <details>
          <summary>How it works</summary>
          <ol>
            <li>Your AI opens with a prompt ready to send.</li>
            <li>It reads its own history of your chats and writes the story. The prompt tells it to leave out health, money, names and work details.</li>
            <li>It gives you a link to tap or a block to copy. Either one brings the story back here.</li>
            <li>You edit or remove cards, then save the images.</li>
          </ol>
          <p>This site has no accounts and no database. Your story stays in your browser and in the link.</p>
        </details>
      </section>
    </div>
  );
}
