import { IconExternalLink, IconKey, IconShieldLock, IconTrash, IconX } from "@tabler/icons-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { ADS, ADS_PROFILE, ADS_TERMS, type KeyState } from "./lib/cams";

interface Props {
  state: KeyState;
  onSave: (key: string, remember: boolean) => Promise<KeyState>;
  onRemove: () => void;
  onClose: () => void;
}

const Out = ({ href, children }: { href: string; children: string }) => (
  <a href={href} target="_blank" rel="noreferrer">{children}<IconExternalLink size={15} aria-hidden /></a>
);

export function KeyDialog({ state, onSave, onRemove, onClose }: Props) {
  const box = useRef<HTMLDialogElement>(null);
  const [key, setKey] = useState("");
  const [remember, setRemember] = useState(false);
  const [problem, setProblem] = useState("");
  const checking = state === "checking";

  useEffect(() => { if (!box.current!.open) box.current!.showModal(); }, []);

  async function save(event: FormEvent) {
    event.preventDefault();
    // The page with the key shows it as a line of a file, "key: ...".
    const clean = key.trim().replace(/^key:\s*/, "");
    if (!clean) return setProblem("Paste your key first.");
    setProblem("");
    const result = await onSave(clean, remember);
    if (result === "valid") onClose();
    else setProblem(result === "rejected" ? "CAMS does not know this key. Copy the whole personal access token from your profile." : "CAMS did not answer, so the key could not be checked. Try again in a moment.");
  }

  return (
    <dialog ref={box} className="dialog" aria-labelledby="key-title" onClose={onClose}
      onClick={(e) => e.target === box.current && box.current.close()}>
      <div className="dialog-body">
        <header>
          <h2 id="key-title">Your CAMS key</h2>
          <button type="button" className="close" aria-label="Close" onClick={() => box.current!.close()}><IconX size={20} aria-hidden /></button>
        </header>
        <p>PV is calculated from the sunlight of CAMS. It is free, but everyone has to use their own key.</p>

        <p className="safe">
          <IconShieldLock size={24} stroke={1.75} aria-hidden />
          <span><b>Your key stays on this device.</b> Your browser uses it only to log in to the Atmosphere Data Store, the service that gave it to you. We never see it.</span>
        </p>

        <form onSubmit={save} noValidate>
          <label className="field">
            <span>Personal access token</span>
            <input type="password" autoComplete="off" spellCheck={false} value={key} aria-invalid={problem !== ""}
              placeholder={state === "valid" ? "A key is already added" : ""} onChange={(e) => setKey(e.target.value)} />
          </label>
          <label className="check">
            <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} />
            <span>Remember it in this browser</span>
          </label>
          {problem && <p className="problem" role="alert">{problem}</p>}
          <div className="buttons">
            <button type="submit" className="primary" disabled={checking}><IconKey size={18} aria-hidden />{checking ? "Checking the key" : "Check and save"}</button>
            {state === "valid" && <button type="button" className="secondary" onClick={onRemove}><IconTrash size={18} aria-hidden />Remove the key</button>}
          </div>
          <p className="hint">If you do not remember it, the key is gone when you close the tab.</p>
        </form>

        <h3>How to get a key</h3>
        <ol className="steps">
          <li>Open the <Out href={ADS}>Atmosphere Data Store</Out> and choose <b>Login - Register</b>. The account is free.</li>
          <li>Log in, open the <Out href={ADS_TERMS}>download page of the CAMS data</Out> and accept the <b>terms of use</b> at the bottom of the form.</li>
          <li>Open <Out href={ADS_PROFILE}>your profile</Out> and copy the <b>personal access token</b>.</li>
          <li>Paste it above.</li>
        </ol>
      </div>
    </dialog>
  );
}
