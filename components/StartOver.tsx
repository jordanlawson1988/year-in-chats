"use client";

import { useId, useRef } from "react";

type Props = {
  onConfirm: () => void;
  className?: string;
};

/**
 * A "Start over" button that asks first. The question is a native modal dialog,
 * so focus stays inside it and Escape or a click outside keeps the visitor where they are.
 */
export default function StartOver({ onConfirm, className }: Props) {
  const box = useRef<HTMLDialogElement>(null);
  const title = useId();

  return (
    <>
      <button type="button" className={className} onClick={() => box.current?.showModal()}>
        Start over
      </button>
      <dialog
        ref={box}
        className="sure"
        aria-labelledby={title}
        onClick={(e) => {
          // A click on the dim area around the box, not inside it.
          if (e.target === e.currentTarget) box.current?.close();
        }}
      >
        <form method="dialog">
          <h2 id={title} className="h">
            Start over?
          </h2>
          <p className="p">Your story, your edits and any export you loaded will be cleared, and you&apos;ll be back at the first screen.</p>
          <div className="btns">
            <button type="submit" className="act alt" autoFocus>
              Keep going
            </button>
            <button
              type="button"
              className="act"
              onClick={() => {
                box.current?.close();
                onConfirm();
              }}
            >
              Start over
            </button>
          </div>
        </form>
      </dialog>
    </>
  );
}
