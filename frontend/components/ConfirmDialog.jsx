"use client";
// "Are you sure?" dialog. Parent calls ref.current.open({ text, action }); action runs on confirm.
import { useImperativeHandle, useRef, useState } from "react";
import { toast } from "../lib/toast";
import AppIcon from "./AppIcon";

export default function ConfirmDialog({ ref, title }) {
  const dialog = useRef(null);
  const action = useRef(null);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);

  useImperativeHandle(ref, () => ({
    open(options) {
      setText(options.text);
      action.current = options.action;
      dialog.current.showModal();
    },
  }));

  async function confirm() {
    setBusy(true);
    try {
      await action.current();
      dialog.current.close();
    } catch (err) {
      toast(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <dialog ref={dialog} className="modal modal-sm">
      <div className="modal-body confirm">
        <div className="confirm-icon">
          <AppIcon name="trash" />
        </div>
        <h3>{title}</h3>
        <p className="muted">{text}</p>
      </div>
      <div className="modal-foot">
        <button type="button" className="btn btn-ghost" onClick={() => dialog.current.close()}>
          Cancel
        </button>
        <button type="button" className="btn btn-danger" disabled={busy} onClick={confirm}>
          Delete
        </button>
      </div>
    </dialog>
  );
}
