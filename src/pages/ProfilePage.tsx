import React, { useState } from 'react';
import { Award, Download, Save, ShieldCheck, Upload, User } from 'lucide-react';
import { AvatarEmblem } from '../components/ArcadeVisuals';
import { useArcade } from '../context/ArcadeContext';
import { GAMES_CATALOG, getLevelInfo, STORE_CATALOG } from '../data/catalog';
import { exportProfileBackup } from '../services/cloudInterface';

export function ProfilePage() {
  const { state, updateProfile, equipStoreItem, importStateJson } = useArcade();
  const [nameInput, setNameInput] = useState(state.profile.displayName);
  const [emailInput, setEmailInput] = useState(state.profile.email ?? '');
  const [modeInput, setModeInput] = useState<'guest' | 'local-account'>(state.profile.mode);
  const [importText, setImportText] = useState('');
  const [showImport, setShowImport] = useState(false);

  const levelInfo = getLevelInfo(state.profile.xp);
  const ownedAvatars = STORE_CATALOG.filter(
    (item) => item.category === 'avatar' && state.inventory.includes(item.id)
  );

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    updateProfile({
      displayName: nameInput,
      email: modeInput === 'local-account' ? emailInput : '',
      mode: modeInput,
    });
  };

  const handleExport = () => {
    const json = exportProfileBackup(state);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `mobeen-pocket-arcade-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      {/* Profile Hero */}
      <div className="glass-panel rounded-3xl p-5 sm:p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-5">
        <div className="flex items-center gap-4">
          <AvatarEmblem avatarId={state.equipped.avatar} size="lg" />
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-display text-xl sm:text-2xl font-black text-white">
                {state.profile.displayName}
              </h1>
              <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-400/40 text-[10px] font-bold text-emerald-300">
                {state.profile.mode === 'guest' ? 'GUEST PLAYER (LOCAL)' : 'LOCAL ACCOUNT'}
              </span>
            </div>
            <p className="text-xs sm:text-sm text-cyan-300 font-semibold mt-0.5">
              Level {levelInfo.level} • {levelInfo.rankTitle}
            </p>
            <p className="text-xs text-slate-400 mt-1">
              Total XP: {state.profile.xp} • Lifetime Coins: {state.profile.totalCoinsEarned} • Games Played:{' '}
              {state.totalGamesPlayed}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleExport}
            className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-semibold text-slate-100 flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-4 h-4 text-cyan-300" />
            Export Backup
          </button>
          <button
            type="button"
            onClick={() => setShowImport((v) => !v)}
            className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-semibold text-slate-100 flex items-center gap-1.5 cursor-pointer"
          >
            <Upload className="w-4 h-4 text-purple-300" />
            Restore Backup
          </button>
        </div>
      </div>

      {showImport && (
        <div className="glass-panel rounded-2xl p-4 space-y-3 border-purple-400/40">
          <p className="text-xs text-slate-300 font-semibold">Paste your exported JSON backup below:</p>
          <textarea
            value={importText}
            onChange={(e) => setImportText(e.target.value)}
            rows={4}
            placeholder='{"platform":"MOBEEN POCKET ARCADE","data":{...}}'
            className="w-full rounded-xl bg-slate-950 border border-slate-700 p-3 text-xs font-mono-arcade text-slate-200 focus:outline-none focus:border-cyan-400"
          />
          <button
            type="button"
            onClick={() => {
              if (importStateJson(importText)) {
                setImportText('');
                setShowImport(false);
              }
            }}
            className="px-4 py-2 rounded-xl bg-purple-500 text-white text-xs font-bold cursor-pointer"
          >
            Import Local Save
          </button>
        </div>
      )}

      {/* Profile Customization & Badges */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <form onSubmit={handleSave} className="glass-panel rounded-3xl p-5 space-y-4">
          <h2 className="font-display text-sm sm:text-base font-bold text-white flex items-center gap-2">
            <User className="w-4 h-4 text-cyan-300" />
            Profile & Player Mode
          </h2>

          <div>
            <label htmlFor="displayName" className="block text-xs text-slate-400 mb-1">
              Arcade Callsign (max 20 chars)
            </label>
            <input
              id="displayName"
              type="text"
              maxLength={20}
              value={nameInput}
              onChange={(e) => setNameInput(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950/90 border border-slate-700 text-sm text-white focus:outline-none focus:border-cyan-400"
            />
          </div>

          <div>
            <span className="block text-xs text-slate-400 mb-1.5">Player Mode</span>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setModeInput('guest')}
                className={`p-3 rounded-xl border text-left text-xs cursor-pointer transition ${
                  modeInput === 'guest'
                    ? 'bg-emerald-500/15 border-emerald-400/60 text-emerald-200'
                    : 'bg-slate-900/70 border-slate-800 text-slate-400'
                }`}
              >
                <p className="font-bold">Play as Guest</p>
                <p className="text-[11px] opacity-80 mt-0.5">Instant offline local profile</p>
              </button>
              <button
                type="button"
                onClick={() => setModeInput('local-account')}
                className={`p-3 rounded-xl border text-left text-xs cursor-pointer transition ${
                  modeInput === 'local-account'
                    ? 'bg-cyan-500/15 border-cyan-400/60 text-cyan-200'
                    : 'bg-slate-900/70 border-slate-800 text-slate-400'
                }`}
              >
                <p className="font-bold">Local Registered Profile</p>
                <p className="text-[11px] opacity-80 mt-0.5">Ready for future cloud sync</p>
              </button>
            </div>
          </div>

          {modeInput === 'local-account' && (
            <div>
              <label htmlFor="localEmail" className="block text-xs text-slate-400 mb-1">
                Optional Email (stored locally only until cloud sync is enabled)
              </label>
              <input
                id="localEmail"
                type="email"
                value={emailInput}
                onChange={(e) => setEmailInput(e.target.value)}
                placeholder="player@example.com"
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950/90 border border-slate-700 text-sm text-white focus:outline-none focus:border-cyan-400"
              />
            </div>
          )}

          <div>
            <span className="block text-xs text-slate-400 mb-2">Equipped Avatar (Unlock more in Store)</span>
            <div className="flex flex-wrap gap-2.5">
              {ownedAvatars.map((av) => (
                <button
                  key={av.id}
                  type="button"
                  onClick={() => equipStoreItem(av.id)}
                  className={`p-1.5 rounded-2xl border-2 cursor-pointer transition ${
                    state.equipped.avatar === av.id
                      ? 'border-cyan-400 bg-cyan-400/15'
                      : 'border-slate-800 bg-slate-900/70 hover:border-slate-600'
                  }`}
                  title={av.name}
                >
                  <AvatarEmblem avatarId={av.id} size="sm" />
                </button>
              ))}
            </div>
          </div>

          <button
            type="submit"
            className="w-full py-2.5 rounded-xl bg-gradient-to-r from-cyan-400 to-emerald-400 text-slate-950 font-display font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Save className="w-4 h-4" />
            SAVE LOCAL PROFILE
          </button>
        </form>

        {/* Badges & Per-Game Statistics */}
        <div className="space-y-5">
          <div className="glass-panel rounded-3xl p-5">
            <h2 className="font-display text-sm sm:text-base font-bold text-white flex items-center gap-2 mb-3">
              <Award className="w-4 h-4 text-amber-300" />
              Earned Badges ({state.profile.badges.length})
            </h2>
            <div className="flex flex-wrap gap-2">
              {state.profile.badges.map((badge) => (
                <span
                  key={badge}
                  className="px-3 py-1.5 rounded-xl bg-amber-400/15 border border-amber-400/40 text-xs font-semibold text-amber-200 flex items-center gap-1.5"
                >
                  <ShieldCheck className="w-3.5 h-3.5 text-amber-300" />
                  {badge}
                </span>
              ))}
            </div>
          </div>

          <div className="glass-panel rounded-3xl p-5">
            <h2 className="font-display text-sm sm:text-base font-bold text-white mb-3">
              Game Career Statistics
            </h2>
            <div className="space-y-2">
              {GAMES_CATALOG.map((g) => {
                const st = state.stats[g.id];
                return (
                  <div
                    key={g.id}
                    className="flex items-center justify-between text-xs p-2.5 rounded-xl bg-slate-900/75 border border-slate-800/80"
                  >
                    <span className="font-semibold text-white">{g.title}</span>
                    <div className="flex items-center gap-4 font-mono-arcade">
                      <span className="text-slate-400">{st.plays} plays</span>
                      <span className="text-amber-300 font-bold">BEST {st.highScore}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
