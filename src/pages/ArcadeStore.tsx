import { useMemo, useState } from 'react';
import { Check, Coins, Lock, ShoppingBag, Sparkles } from 'lucide-react';
import { AvatarEmblem } from '../components/ArcadeVisuals';
import { useArcade } from '../context/ArcadeContext';
import { STORE_CATALOG } from '../data/catalog';
import type { StoreCategory } from '../types/arcade';

const CATEGORY_TABS: Array<{ id: 'all' | StoreCategory; label: string }> = [
  { id: 'all', label: `All (${STORE_CATALOG.length})` },
  { id: 'snake-skin', label: 'Snake Skins' },
  { id: 'ship-skin', label: 'Spaceships' },
  { id: 'weapon-fx', label: 'Space Weapons' },
  { id: 'paddle-skin', label: 'Paddle Designs' },
  { id: 'vehicle-skin', label: 'Road Vehicles' },
  { id: 'avatar', label: 'Avatars' },
  { id: 'background', label: 'Backgrounds' },
  { id: 'pixel-theme', label: 'Pixel Themes' },
  { id: 'effect', label: 'Visual FX' },
];

export function ArcadeStore() {
  const { state, buyStoreItem, equipStoreItem } = useArcade();
  const [category, setCategory] = useState<'all' | StoreCategory>('all');

  const items = useMemo(
    () =>
      category === 'all'
        ? STORE_CATALOG
        : STORE_CATALOG.filter((item) => item.category === category),
    [category]
  );

  return (
    <div className="space-y-5">
      <div className="glass-panel rounded-3xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-xl sm:text-2xl font-black text-white flex items-center gap-2">
            <ShoppingBag className="w-6 h-6 text-amber-300" />
            ARCADE COSMETICS STORE
          </h1>
          <p className="text-xs sm:text-sm text-slate-400 mt-1">
            Spend real earned Arcade Coins on skins, avatars, themes, and FX. Earned 100% through gameplay — zero fake payments!
          </p>
        </div>

        <div className="px-4 py-2.5 rounded-2xl bg-amber-400/15 border border-amber-400/45 flex items-center gap-2.5">
          <Coins className="w-5 h-5 text-amber-300" />
          <div>
            <p className="font-mono-arcade font-bold text-lg text-amber-200 leading-none">
              {state.profile.coins}
            </p>
            <p className="text-[10px] text-amber-300/80 uppercase">Available Balance</p>
          </div>
        </div>
      </div>

      {/* Category Filter */}
      <div className="flex items-center gap-1.5 flex-wrap">
        {CATEGORY_TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setCategory(tab.id)}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer border transition ${
              category === tab.id
                ? 'bg-amber-400/20 text-amber-200 border-amber-400/60'
                : 'bg-slate-900/70 text-slate-400 border-slate-800 hover:text-slate-200'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Store Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {items.map((item) => {
          const owned = state.inventory.includes(item.id);
          const equipped = state.equipped[item.category] === item.id;
          const canAfford = state.profile.coins >= item.price;

          return (
            <div
              key={item.id}
              className={`glass-panel rounded-3xl p-4 flex flex-col justify-between gap-4 border ${
                equipped
                  ? 'border-cyan-400/60 shadow-[0_0_22px_rgba(0,245,212,0.14)]'
                  : 'border-slate-800/80'
              }`}
            >
              <div>
                {/* Preview Banner */}
                <div
                  className="h-24 rounded-2xl mb-3 flex items-center justify-center relative overflow-hidden border border-slate-700/60"
                  style={{
                    background: `linear-gradient(135deg, ${item.previewPrimary}33, ${item.previewSecondary}44, #070912)`,
                  }}
                >
                  {item.category === 'avatar' ? (
                    <AvatarEmblem avatarId={item.id} size="md" />
                  ) : (
                    <div className="flex items-center gap-2">
                      <span
                        className="w-8 h-8 rounded-lg shadow-lg border border-white/20"
                        style={{ backgroundColor: item.previewPrimary }}
                      />
                      <span
                        className="w-8 h-8 rounded-lg shadow-lg border border-white/20"
                        style={{ backgroundColor: item.previewSecondary }}
                      />
                      <span
                        className="w-8 h-8 rounded-lg shadow-lg border border-white/20"
                        style={{ backgroundColor: item.previewAccent }}
                      />
                    </div>
                  )}
                  <span className="absolute top-2 right-2 px-2 py-0.5 rounded-md bg-slate-950/85 text-[10px] font-mono-arcade text-amber-300">
                    {item.rarity}
                  </span>
                </div>

                <h3 className="font-display font-bold text-sm text-white">{item.name}</h3>
                <p className="text-xs text-slate-400 mt-1">{item.description}</p>
              </div>

              <div>
                {equipped ? (
                  <div className="w-full py-2.5 rounded-xl bg-cyan-400/15 border border-cyan-400/50 text-cyan-200 font-bold text-xs flex items-center justify-center gap-1.5">
                    <Check className="w-4 h-4" />
                    EQUIPPED
                  </div>
                ) : owned ? (
                  <button
                    type="button"
                    onClick={() => equipStoreItem(item.id)}
                    className="w-full py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600 text-white font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer transition"
                  >
                    <Sparkles className="w-4 h-4 text-cyan-300" />
                    EQUIP ITEM
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={!canAfford}
                    onClick={() => buyStoreItem(item.id)}
                    className={`w-full py-2.5 rounded-xl font-display font-bold text-xs flex items-center justify-center gap-1.5 transition ${
                      canAfford
                        ? 'bg-gradient-to-r from-amber-400 to-orange-400 text-slate-950 cursor-pointer hover:brightness-110'
                        : 'bg-slate-900 border border-slate-800 text-slate-500 cursor-not-allowed'
                    }`}
                  >
                    {canAfford ? <Coins className="w-4 h-4" /> : <Lock className="w-3.5 h-3.5" />}
                    {canAfford ? `UNLOCK FOR ${item.price} COINS` : `NEED ${item.price} COINS`}
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
