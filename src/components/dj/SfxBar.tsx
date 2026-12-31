import { useRef } from "react";
import { Square } from "lucide-react";
import { create } from "zustand";
import { audioEngine } from "../../audio/audioEngine";
import { basicSfx, type BasicSfx } from "../../audio/basicSfx";

const useSfx = create<{ volume: number; playing: Partial<Record<BasicSfx, number>> }>(() => ({ volume: 80, playing: {} }));
let presses = 0;

export function triggerSfxPad(index: number) {
  const pad = basicSfx[index];
  if (!pad) return;
  const press = ++presses;
  void audioEngine.playSfx(pad.id, useSfx.getState().volume).then((length) => {
    useSfx.setState((s) => ({ playing: { ...s.playing, [pad.id]: press } }));
    window.setTimeout(() => {
      if (useSfx.getState().playing[pad.id] === press) useSfx.setState((s) => ({ playing: { ...s.playing, [pad.id]: undefined } }));
    }, length * 1000);
  });
}

export function SfxBar() {
  const { volume, playing } = useSfx();
  // Mouse fires on press for tight timing. Touch and keyboard wait for the click, which browsers require to start audio.
  const byMouse = useRef(false);
  return (
    <section className="sfx-bar" aria-label="Sound effects">
      <small>Sound FX</small>
      <div>
        {basicSfx.map((pad, index) => (
          <button key={pad.id} type="button" data-active={Boolean(playing[pad.id])} onPointerDown={(event) => { byMouse.current = event.pointerType === "mouse" && event.button === 0; if (byMouse.current) triggerSfxPad(index); }}
            onClick={() => { if (!byMouse.current) triggerSfxPad(index); byMouse.current = false; }}>
            {pad.label} <kbd>{index + 1}</kbd>
          </button>
        ))}
        <button type="button" className="sfx-stop" aria-label="Stop sound effects" title="Stop sound effects" onClick={() => { audioEngine.stopSfx(); useSfx.setState({ playing: {} }); }}>
          <Square size={13} />
        </button>
      </div>
      <label>
        <span>Volume</span>
        <input type="range" className="dj-range" aria-label="Sound effects volume" min={0} max={100} value={volume} onChange={(event) => useSfx.setState({ volume: Number(event.target.value) })} />
      </label>
    </section>
  );
}
