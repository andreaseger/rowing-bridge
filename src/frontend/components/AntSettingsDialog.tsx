import { useEffect, useState } from "react";

import ConfigDialog from "./ConfigDialog";
import {
  DEFAULT_ANT_CLIENT_CONFIG,
  getAntConfig,
  saveAntClientConfig,
  type AntClientConfig,
} from "../config";

type Props = { isOpen: boolean; onClose: () => void };

const FIELDS: { key: Exclude<keyof AntClientConfig, "networkKeyHex">; label: string }[] = [
  { key: "deviceNumber", label: "Device number" },
  { key: "manufacturerId", label: "Manufacturer ID" },
  { key: "productId", label: "Product ID" },
  { key: "hwRevision", label: "HW revision" },
  { key: "swMain", label: "SW main" },
  { key: "swSupplemental", label: "SW supplemental" },
];

const inputClass =
  "num mt-1 w-full rounded-md border border-line2 bg-bg px-2 py-1.5 text-[16px] text-ink outline-none focus:border-teal";

/** ANT+ device identity and network key (persisted in localStorage) */
export default function AntSettingsDialog({ isOpen, onClose }: Props) {
  const [form, setForm] = useState<AntClientConfig>(DEFAULT_ANT_CLIENT_CONFIG);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setMessage(null);
    getAntConfig()
      .then((c) =>
        setForm({
          deviceNumber: c.deviceNumber,
          manufacturerId: c.manufacturerId,
          productId: c.productId,
          hwRevision: c.hwRevision,
          swMain: c.swMain,
          swSupplemental: c.swSupplemental,
          networkKeyHex: Array.from(c.networkKey, (b) => b.toString(16).padStart(2, "0")).join(""),
        }),
      )
      .catch((e) => setMessage({ ok: false, text: `Could not load settings: ${e?.message ?? e}` }));
  }, [isOpen]);

  const save = () => {
    try {
      saveAntClientConfig(form);
      setMessage({ ok: true, text: "Saved. Used from the next session on." });
    } catch (e) {
      setMessage({ ok: false, text: (e as Error)?.message ?? String(e) });
    }
  };

  return (
    <ConfigDialog isOpen={isOpen} onClose={onClose} title="ANT+ settings">
      <div className="grid grid-cols-2 gap-x-3 gap-y-2 sm:grid-cols-3">
        {FIELDS.map((f) => (
          <label key={f.key} className="lbl flex flex-col text-[11px]">
            {f.label}
            <input
              type="number"
              inputMode="numeric"
              value={form[f.key]}
              onInput={(e) =>
                setForm({ ...form, [f.key]: Number((e.target as HTMLInputElement).value) })
              }
              className={inputClass}
            />
          </label>
        ))}
        <label className="lbl col-span-2 flex flex-col text-[11px] sm:col-span-3">
          Network key (16 hex chars)
          <input
            type="text"
            value={form.networkKeyHex}
            spellcheck={false}
            autoComplete="off"
            onInput={(e) =>
              setForm({ ...form, networkKeyHex: (e.target as HTMLInputElement).value })
            }
            className={`${inputClass} font-mono`}
            placeholder="0000000000000000"
          />
        </label>
      </div>
      {message && (
        <p
          className="mt-2 text-[13px]"
          style={{ color: message.ok ? "var(--green)" : "var(--red)" }}
        >
          {message.text}
        </p>
      )}
      <div className="mt-3 flex gap-2">
        <button type="button" className="btn btn-primary" onClick={save}>
          Save
        </button>
        <button type="button" className="btn" onClick={() => setForm(DEFAULT_ANT_CLIENT_CONFIG)}>
          Reset to defaults
        </button>
      </div>
      <p className="text-dim mt-3 text-[12px] leading-snug">
        Keep your ANT+ network key private; it is stored only in this browser. See
        docs/network-key.md.
      </p>
    </ConfigDialog>
  );
}
