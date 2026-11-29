'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useAuth } from '@/components/AuthContext';
import { useTheme, COLOR_THEMES } from '@/components/ThemeContext';
import { updateUserProfile, uploadProfileAvatar, deleteProfileAvatar } from '@/lib/api';
import {
  Camera,
  Check,
  ExternalLink,
  Loader2,
  Moon,
  Palette,
  Sun,
  Trash2,
  User,
} from 'lucide-react';

export default function SenseiProfileSettingsPanel({ mode = 'profile', schoolName = '', onToast }) {
  const { user, refreshUser } = useAuth();
  const { theme, setTheme, colorTheme, setColorTheme } = useTheme();

  const [username, setUsername] = useState('');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [country, setCountry] = useState('');
  const [location, setLocation] = useState('');
  const [bio, setBio] = useState('');
  const [saving, setSaving] = useState(false);
  const [avatarBusy, setAvatarBusy] = useState(false);

  useEffect(() => {
    if (!user) return;
    setUsername(user.username || '');
    setFirstName(user.first_name || '');
    setLastName(user.last_name || '');
    setCountry(user.profile?.country || '');
    setLocation(user.profile?.location || '');
    setBio(user.profile?.bio || '');
  }, [user]);

  const notify = (msg) => {
    if (onToast) onToast(msg);
  };

  const handleAvatarUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      notify('Please choose an image under 5 MB.');
      e.target.value = '';
      return;
    }
    setAvatarBusy(true);
    try {
      const res = await uploadProfileAvatar(file);
      if (refreshUser) await refreshUser();
      notify(`Profile photo updated! (${res?.size_kb || 20} KB WebP)`);
    } catch (err) {
      notify(err?.message || 'Failed to upload photo.');
    } finally {
      setAvatarBusy(false);
      e.target.value = '';
    }
  };

  const handleAvatarRemove = async () => {
    if (!window.confirm('Remove your profile photo?')) return;
    setAvatarBusy(true);
    try {
      await deleteProfileAvatar();
      if (refreshUser) await refreshUser();
      notify('Profile photo removed.');
    } catch (err) {
      notify(err?.message || 'Failed to remove photo.');
    } finally {
      setAvatarBusy(false);
    }
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await updateUserProfile({
        username: username.trim(),
        first_name: firstName.trim(),
        last_name: lastName.trim(),
        country: country.trim(),
        location: location.trim(),
        bio: bio.trim(),
      });
      if (refreshUser) await refreshUser();
      notify('Sensei profile updated!');
    } catch (err) {
      notify(err?.message || 'Failed to update profile.');
    } finally {
      setSaving(false);
    }
  };

  if (mode === 'settings') {
    return (
      <div className="bg-white dark:bg-slate-900 border border-[#CBE5E3] dark:border-slate-800 rounded-3xl p-5 sm:p-7 space-y-6">
        <div>
          <div className="flex items-center gap-2">
            <Palette className="w-5 h-5 text-japan-red" />
            <h2 className="text-lg font-black text-slate-900 dark:text-white">
              Appearance &amp; Color Theme
            </h2>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Personalize your Sensei LMS Portal and study pages with your preferred Japanese color palette and brightness mode.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {COLOR_THEMES.map((ct) => {
            const isSelected = colorTheme === ct.id;
            return (
              <button
                key={ct.id}
                type="button"
                onClick={() => {
                  setColorTheme(ct.id);
                  notify(`Theme switched to ${ct.name}!`);
                }}
                className={`text-left rounded-2xl border-2 p-3.5 transition-all cursor-pointer ${
                  isSelected
                    ? 'border-japan-red bg-slate-50/90 dark:bg-slate-800/70 shadow-md'
                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60 hover:border-slate-300 dark:hover:border-slate-700'
                }`}
              >
                <div className="h-24 w-full rounded-xl overflow-hidden flex flex-col border border-black/10 shadow-xs mb-3">
                  {ct.swatches.map((hex) => (
                    <div key={hex} className="flex-1 w-full" style={{ backgroundColor: hex }} />
                  ))}
                </div>

                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-xs font-black text-slate-900 dark:text-white truncate">{ct.name}</p>
                    <p className="text-[10px] font-bold text-slate-400">{ct.jpName}</p>
                  </div>
                  {isSelected && (
                    <span className="w-5 h-5 rounded-full bg-japan-red text-white flex items-center justify-center shrink-0">
                      <Check className="w-3 h-3" />
                    </span>
                  )}
                </div>

                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1.5 leading-snug">
                  {ct.tagline}
                </p>

                <div className="flex items-center gap-1.5 mt-2.5 pt-2 border-t border-slate-100 dark:border-slate-800">
                  {ct.swatches.map((hex) => (
                    <span
                      key={hex}
                      title={hex}
                      className="w-4 h-4 rounded-full border border-black/15"
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                </div>
              </button>
            );
          })}
        </div>

        <div className="pt-4 border-t border-slate-100 dark:border-slate-800">
          <h3 className="text-xs font-black uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-3">
            Display Brightness
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-lg">
            <button
              type="button"
              onClick={() => {
                setTheme('light');
                notify('Switched to Daylight Mode.');
              }}
              className={`flex items-center gap-2.5 p-3.5 rounded-2xl border-2 text-xs font-black cursor-pointer transition ${
                theme === 'light'
                  ? 'border-japan-red bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white'
                  : 'border-slate-200 dark:border-slate-800 text-slate-500 hover:border-slate-300'
              }`}
            >
              <Sun className="w-4 h-4 text-amber-500" />
              <span>Daylight Mode</span>
              {theme === 'light' && <Check className="w-3.5 h-3.5 ml-auto text-japan-red" />}
            </button>
            <button
              type="button"
              onClick={() => {
                setTheme('dark');
                notify('Switched to Midnight Dark Mode.');
              }}
              className={`flex items-center gap-2.5 p-3.5 rounded-2xl border-2 text-xs font-black cursor-pointer transition ${
                theme === 'dark'
                  ? 'border-japan-red bg-slate-900 text-white'
                  : 'border-slate-200 dark:border-slate-800 text-slate-500 hover:border-slate-300'
              }`}
            >
              <Moon className="w-4 h-4 text-indigo-400" />
              <span>Midnight Dark</span>
              {theme === 'dark' && <Check className="w-3.5 h-3.5 ml-auto text-japan-red" />}
            </button>
          </div>
        </div>
      </div>
    );
  }

  // PROFILE MODE
  const avatarUrl = user?.profile?.avatar_url || null;
  const displayName = user?.full_name || user?.username || 'Sensei';

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      {/* Left Card: Avatar & Identity */}
      <div className="lg:col-span-4 bg-white dark:bg-slate-900 border border-[#CBE5E3] dark:border-slate-800 rounded-3xl p-6 flex flex-col items-center text-center space-y-4 self-start">
        <div className="relative">
          <div className="w-28 h-28 rounded-full ring-4 ring-[#CBE5E3] dark:ring-slate-700 bg-gradient-to-tr from-[#2C687B] to-japan-red text-white font-black text-3xl flex items-center justify-center overflow-hidden shadow-md">
            {avatarUrl ? (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img src={avatarUrl} alt={displayName} className="w-full h-full object-cover" />
            ) : (
              displayName.slice(0, 1).toUpperCase()
            )}
          </div>
          <label className="absolute bottom-0 right-0 w-9 h-9 rounded-full bg-slate-900 hover:bg-japan-red text-white flex items-center justify-center shadow-lg cursor-pointer transition">
            {avatarBusy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Camera className="w-4 h-4" />}
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              className="hidden"
              disabled={avatarBusy}
              onChange={handleAvatarUpload}
            />
          </label>
        </div>

        <div>
          <h3 className="text-lg font-black text-slate-900 dark:text-white">{displayName}</h3>
          <p className="text-xs font-mono text-slate-500">@{user?.username}</p>
          {schoolName && (
            <span className="mt-2 inline-block px-3 py-1 rounded-full bg-[#EAF4F4] dark:bg-slate-800 text-[#2C687B] dark:text-[#8CC7C4] text-[11px] font-black">
              Sensei • {schoolName}
            </span>
          )}
        </div>

        <p className="text-[11px] text-slate-400">
          Photos auto-compress to crisp 256×256 WebP (~20 KB).
        </p>

        <div className="w-full pt-2 flex flex-col gap-2">
          {user?.username && (
            <Link
              href={`/profile/${encodeURIComponent(user.username)}`}
              className="w-full py-2.5 px-4 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 text-xs font-extrabold flex items-center justify-center gap-1.5 transition"
            >
              <span>View Public Profile</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </Link>
          )}
          {avatarUrl && (
            <button
              type="button"
              disabled={avatarBusy}
              onClick={handleAvatarRemove}
              className="w-full py-2 px-4 rounded-xl border border-rose-200 dark:border-rose-900/60 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Remove Photo</span>
            </button>
          )}
        </div>
      </div>

      {/* Right Card: Sensei Profile Form */}
      <form
        onSubmit={handleSaveProfile}
        className="lg:col-span-8 bg-white dark:bg-slate-900 border border-[#CBE5E3] dark:border-slate-800 rounded-3xl p-6 space-y-4"
      >
        <div className="flex items-center gap-2 pb-2 border-b border-slate-100 dark:border-slate-800">
          <User className="w-5 h-5 text-japan-red" />
          <h2 className="text-base font-black text-slate-900 dark:text-white">
            Sensei / Coordinator Profile Details
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label className="block text-[11px] font-bold text-slate-500 mb-1">First Name</label>
            <input
              type="text"
              value={firstName}
              onChange={(e) => setFirstName(e.target.value)}
              className="w-full h-11 px-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-[#CBE5E3] dark:border-slate-700 text-xs font-semibold outline-none focus:border-japan-red"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-500 mb-1">Last Name / Title</label>
            <input
              type="text"
              value={lastName}
              onChange={(e) => setLastName(e.target.value)}
              className="w-full h-11 px-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-[#CBE5E3] dark:border-slate-700 text-xs font-semibold outline-none focus:border-japan-red"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-500 mb-1">Username</label>
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="w-full h-11 px-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-[#CBE5E3] dark:border-slate-700 text-xs font-mono font-bold outline-none focus:border-japan-red"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-500 mb-1">Country</label>
            <input
              type="text"
              value={country}
              onChange={(e) => setCountry(e.target.value)}
              className="w-full h-11 px-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-[#CBE5E3] dark:border-slate-700 text-xs font-semibold outline-none focus:border-japan-red"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-[11px] font-bold text-slate-500 mb-1">City / Campus Location</label>
            <input
              type="text"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              className="w-full h-11 px-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-[#CBE5E3] dark:border-slate-700 text-xs font-semibold outline-none focus:border-japan-red"
            />
          </div>
        </div>

        <div>
          <label className="block text-[11px] font-bold text-slate-500 mb-1">Sensei Bio / Academy Focus</label>
          <textarea
            rows={3}
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            placeholder="Share your teaching experience, JLPT/JFT specialization, or academy mission..."
            className="w-full p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-[#CBE5E3] dark:border-slate-700 text-xs font-semibold outline-none focus:border-japan-red"
          />
        </div>

        <button
          type="submit"
          disabled={saving}
          className="px-6 py-2.5 rounded-xl bg-japan-red hover:bg-japan-redhover text-white text-xs font-black cursor-pointer disabled:opacity-50 transition"
        >
          {saving ? 'Saving...' : 'Save Sensei Profile'}
        </button>
      </form>
    </div>
  );
}
