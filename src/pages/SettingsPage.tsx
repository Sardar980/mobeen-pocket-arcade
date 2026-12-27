import { useState } from 'react';
import {
  Download,
  Monitor,
  Music,
  RotateCcw,
  Settings,
  Smartphone,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { soundEngine } from '../audio/soundEngine';
import { useArcade } from '../context/ArcadeContext';

export function SettingsPage() {
  const {
    state,
    updateAudioSettings,
    updateAppSettings,
    resetAllData,
    canInstallPwa,
    triggerPwaInstall,
  } = useArcade();
  const [confirmReset, setConfirmReset] = useState(false);

  const { audio } = state.settings;

  return (
    <div className="space-y-5 max-w-3xl mx-auto">
      <div className="glass-panel rounded-3xl p-5">
        <h1 className="font-display text-xl sm:text-2xl font-black text-white flex items-center gap-2">
          <Settings className="w-6 h-6 text-cyan-300" />
          ARCADE SETTINGS
        </h1>
        <p className="text-xs sm:text-sm text-slate-400 mt-1">
          Configure sound effects, background chiptune synth music, visual display, mobile touch pads, and local data.
        </p>
      </div>

      {/* Sound & Music */}
      <div className="glass-panel rounded-3xl p-5 space-y-5">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-base font-bold text-white flex items-center gap-2">
            {audio.muted ? <VolumeX className="w-5 h-5 text-rose-400" /> : <Volume2 className="w-5 h-5 text-emerald-400" />}
            Audio & Chiptune Music
          </h2>
          <button
            type="button"
            onClick={() => updateAudioSettings({ muted: !audio.muted })}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold border cursor-pointer ${
              audio.muted
                ? 'bg-rose-500/20 border-rose-400/50 text-rose-200'
                : 'bg-emerald-500/20 border-emerald-400/50 text-emerald-200'
            }`}
          >
            {audio.muted ? 'MUTED' : 'SOUND ACTIVE'}
          </button>
        </div>

        <div className="space-y-4">
          <div>
            <div className="flex justify-between text-xs mb-1.5">
              <span className="text-slate-300">Sound Effects (SFX) Volume</span>
              <span className="font-mono-arcade text-cyan-300">{Math.round(audio.sfxVolume * 100)}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={audio.sfxVolume}
              onChange={(e) => updateAudioSettings({ sfxVolume: Number(e.target.value) })}
              onPointerUp={() => soundEngine.play('coin')}
              className="w-full accent-cyan-400 cursor-pointer"
            />
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-slate-800/80">
            <div className="flex items-center gap-2 text-xs text-slate-300">
              <Music className="w-4 h-4 text-purple-300" />
              Background Synth Music Loop
            </div>
            <button
              type="button"
              onClick={() => updateAudioSettings({ musicEnabled: !audio.musicEnabled })}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold border cursor-pointer ${
                audio.musicEnabled
                  ? 'bg-purple-500/25 border-purple-400/60 text-purple-200'
                  : 'bg-slate-800 border-slate-700 text-slate-400'
              }`}
            >
              {audio.musicEnabled ? 'MUSIC: ON' : 'MUSIC: OFF'}
            </button>
          </div>

          <div>
            <div className="flex justify-between text-xs mb-1.5">
              <span className="text-slate-300">Music Volume</span>
              <span className="font-mono-arcade text-purple-300">{Math.round(audio.musicVolume * 100)}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={audio.musicVolume}
              onChange={(e) => updateAudioSettings({ musicVolume: Number(e.target.value) })}
              className="w-full accent-purple-400 cursor-pointer"
            />
          </div>

          <div className="flex flex-wrap gap-2 pt-1">
            {(['coin', 'shoot', 'powerup', 'achievement'] as const).map((sfx) => (
              <button
                key={sfx}
                type="button"
                onClick={() => soundEngine.play(sfx)}
                className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs capitalize text-slate-200 cursor-pointer"
              >
                Test {sfx}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Display & Mobile Controls */}
      <div className="glass-panel rounded-3xl p-5 space-y-4">
        <h2 className="font-display text-base font-bold text-white flex items-center gap-2">
          <Monitor className="w-5 h-5 text-cyan-300" />
          Display & Mobile Controls
        </h2>

        <div className="flex items-center justify-between py-2 border-b border-slate-800/80">
          <div>
            <p className="text-sm font-semibold text-white">Retro CRT Scanlines Overlay</p>
            <p className="text-xs text-slate-400">Subtle arcade monitor scanline texture across the app.</p>
          </div>
          <button
            type="button"
            onClick={() => updateAppSettings({ crtScanlines: !state.settings.crtScanlines })}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold border cursor-pointer ${
              state.settings.crtScanlines
                ? 'bg-cyan-500/20 border-cyan-400/60 text-cyan-200'
                : 'bg-slate-800 border-slate-700 text-slate-400'
            }`}
          >
            {state.settings.crtScanlines ? 'ON' : 'OFF'}
          </button>
        </div>

        <div className="flex items-center justify-between py-2 border-b border-slate-800/80">
          <div>
            <p className="text-sm font-semibold text-white">Reduced Motion</p>
            <p className="text-xs text-slate-400">Disables UI glow pulses and transitions for calmer viewing or battery savings.</p>
          </div>
          <button
            type="button"
            onClick={() => updateAppSettings({ reducedMotion: !state.settings.reducedMotion })}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold border cursor-pointer ${
              state.settings.reducedMotion
                ? 'bg-cyan-500/20 border-cyan-400/60 text-cyan-200'
                : 'bg-slate-800 border-slate-700 text-slate-400'
            }`}
          >
            {state.settings.reducedMotion ? 'ON' : 'OFF'}
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 py-2 border-b border-slate-800/80">
          <div>
            <p className="text-sm font-semibold text-white flex items-center gap-1.5">
              <Smartphone className="w-4 h-4 text-emerald-400" />
              Mobile Touch D-Pad Size
            </p>
            <p className="text-xs text-slate-400">Adjust on-screen directional controls for your thumb comfort.</p>
          </div>
          <div className="flex gap-1.5">
            {(['compact', 'standard', 'large'] as const).map((sz) => (
              <button
                key={sz}
                type="button"
                onClick={() => updateAppSettings({ touchControlSize: sz })}
                className={`px-3 py-1.5 rounded-xl text-xs capitalize cursor-pointer border ${
                  state.settings.touchControlSize === sz
                    ? 'bg-emerald-500/20 border-emerald-400/60 text-emerald-200'
                    : 'bg-slate-800 border-slate-700 text-slate-400'
                }`}
              >
                {sz}
              </button>
            ))}
          </div>
        </div>

        {canInstallPwa && (
          <div className="flex items-center justify-between pt-1">
            <div>
              <p className="text-sm font-semibold text-white">Install Pocket Arcade PWA</p>
              <p className="text-xs text-slate-400">Add app icon to your home screen for full-screen offline play.</p>
            </div>
            <button
              type="button"
              onClick={triggerPwaInstall}
              className="px-4 py-2 rounded-xl bg-gradient-to-r from-cyan-400 to-emerald-400 text-slate-950 font-bold text-xs flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-4 h-4" />
              Install App
            </button>
          </div>
        )}
      </div>

      {/* Danger Zone: Reset Local Data */}
      <div className="glass-panel rounded-3xl p-5 border-rose-500/30">
        <h2 className="font-display text-sm font-bold text-rose-300 mb-1">Local Storage Management</h2>
        <p className="text-xs text-slate-400 mb-3">
          Clears local high scores, coins, missions, and inventory back to a fresh Guest profile.
        </p>
        {!confirmReset ? (
          <button
            type="button"
            onClick={() => setConfirmReset(true)}
            className="px-4 py-2 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-400/40 text-xs font-bold text-rose-200 flex items-center gap-1.5 cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            Reset All Local Progress
          </button>
        ) : (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                resetAllData();
                setConfirmReset(false);
              }}
              className="px-4 py-2 rounded-xl bg-rose-500 text-white text-xs font-bold cursor-pointer"
            >
              Confirm Permanent Reset
            </button>
            <button
              type="button"
              onClick={() => setConfirmReset(false)}
              className="px-4 py-2 rounded-xl bg-slate-800 text-slate-300 text-xs cursor-pointer"
            >
              Cancel
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
