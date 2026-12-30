import React, { useEffect, useState } from 'react';
import { Icon } from './Icon';
import { useApp } from '../context/AppContext';
import { useAuth } from '../context/AuthContext';
import type { Language, UserProfile } from '../types';

const AVATAR_TONES: Array<{
  id: UserProfile['avatarTone'];
  bg: string;
  labelEn: string;
  labelTa: string;
}> = [
  { id: 'lavender', bg: 'bg-tile-lavender text-on-tile', labelEn: 'Lavender', labelTa: 'லாவெண்டர்' },
  { id: 'sky', bg: 'bg-tile-sky text-on-tile', labelEn: 'Sky', labelTa: 'நீலம்' },
  { id: 'mint', bg: 'bg-tile-mint text-on-tile', labelEn: 'Mint', labelTa: 'பச்சை' },
  { id: 'peach', bg: 'bg-tile-peach text-on-tile', labelEn: 'Peach', labelTa: 'பீச்' },
  { id: 'pink', bg: 'bg-tile-pink text-on-tile', labelEn: 'Rose', labelTa: 'இளஞ்சிவப்பு' },
];

export function EditProfilePanel({ onClose }: { onClose: () => void }) {
  const {
    language,
    role,
    userProfile,
    updateUserProfile,
    setLanguage,
    showToast,
  } = useApp();
  const { appUser, updateProfile } = useAuth();
  const isTa = language === 'ta';

  const [fullName, setFullName] = useState(appUser?.fullName || userProfile.fullName);
  const [email, setEmail] = useState(appUser?.email || userProfile.email);
  const [phone, setPhone] = useState(userProfile.phone);
  const [bio, setBio] = useState(userProfile.bio);
  const [avatarUrl, setAvatarUrl] = useState(appUser?.avatarUrl || userProfile.avatarUrl);
  const [avatarTone, setAvatarTone] = useState<UserProfile['avatarTone']>(
    userProfile.avatarTone || 'lavender'
  );
  const [preferredLang, setPreferredLang] = useState<Language>(
    appUser?.preferredLanguage || language
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setFullName(appUser?.fullName || userProfile.fullName);
    setEmail(appUser?.email || userProfile.email);
    setPhone(userProfile.phone);
    setBio(userProfile.bio);
    setAvatarUrl(appUser?.avatarUrl || userProfile.avatarUrl);
    setAvatarTone(userProfile.avatarTone || 'lavender');
    setPreferredLang(appUser?.preferredLanguage || language);
  }, [appUser, userProfile, language]);

  const initials =
    fullName
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? '')
      .join('') || 'EP';

  const toneClass =
    AVATAR_TONES.find((t) => t.id === avatarTone)?.bg || 'bg-tile-lavender text-on-tile';

  const roleLabel =
    role === 'faculty'
      ? isTa
        ? 'ஆசிரியர்'
        : 'Faculty'
      : role === 'admin'
        ? isTa
          ? 'நிர்வாகி'
          : 'Admin'
        : isTa
          ? 'மாணவர்'
          : 'Student';

  const campusTag = appUser?.rollNo
    ? appUser.rollNo
    : appUser?.departmentCode
      ? appUser.departmentCode
      : role === 'student'
        ? '21CSE048 • Sem 6'
        : role === 'faculty'
          ? 'CSE Dept'
          : 'Campus Office';

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedName = fullName.trim();
    const cleanedEmail = email.trim();

    if (cleanedName.length < 2) {
      setError(
        isTa
          ? 'முழு பெயர் குறைந்தது 2 எழுத்துகள் இருக்க வேண்டும்.'
          : 'Full name must be at least 2 characters.'
      );
      return;
    }

    if (!appUser && cleanedEmail && !cleanedEmail.includes('@')) {
      setError(
        isTa
          ? 'சரியான மின்னஞ்சல் முகவரியை உள்ளிடவும்.'
          : 'Please enter a valid email address.'
      );
      return;
    }

    setSaving(true);
    setError(null);
    try {
      if (appUser) {
        await updateProfile({
          fullName: cleanedName,
          preferredLanguage: preferredLang,
        });
      }

      updateUserProfile({
        fullName: cleanedName,
        email: appUser ? appUser.email : cleanedEmail || userProfile.email,
        phone: phone.trim(),
        bio: bio.trim(),
        avatarUrl: avatarUrl.trim(),
        avatarTone,
      });

      setLanguage(preferredLang);

      showToast(
        preferredLang === 'ta'
          ? 'சுயவிவரம் வெற்றிகரமாகப் புதுப்பிக்கப்பட்டது!'
          : 'Profile updated successfully!'
      );
      onClose();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : isTa
            ? 'சுயவிவரத்தை சேமிக்க முடியவில்லை.'
            : 'Unable to save profile right now.'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <form
      onSubmit={handleSave}
      className="w-full min-w-0 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start"
    >
      {/* Left Column — Live Profile Preview */}
      <section className="lg:col-span-4 rounded-[24px] bg-light-surface dark:bg-dark-surface border border-light-border dark:border-dark-border p-6 flex flex-col gap-5 shadow-sm">
        <div className="flex flex-col sm:flex-row lg:flex-col items-center sm:items-start lg:items-center text-center sm:text-left lg:text-center gap-4">
          {avatarUrl.trim() ? (
            <img
              src={avatarUrl.trim()}
              alt={fullName || 'Profile'}
              referrerPolicy="no-referrer"
              onError={() => setAvatarUrl('')}
              className="w-24 h-24 rounded-full object-cover border-2 border-light-primary/30 shadow-sm shrink-0"
            />
          ) : (
            <div
              className={`w-24 h-24 rounded-full ${toneClass} flex items-center justify-center font-display text-display-lg shadow-sm shrink-0`}
            >
              {initials}
            </div>
          )}

          <div className="min-w-0 flex flex-col gap-1">
            <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface break-words">
              {fullName.trim() || (isTa ? 'உங்கள் பெயர்' : 'Your Name')}
            </h2>
            <p className="font-body text-body-sm text-light-muted dark:text-dark-muted break-all">
              {email || userProfile.email}
            </p>
            <div className="flex flex-wrap items-center justify-center sm:justify-start lg:justify-center gap-2 pt-1">
              <span className="inline-flex items-center px-3 py-1 rounded-full bg-light-surface-subtle dark:bg-dark-surface-subtle text-light-primary dark:text-dark-primary font-label text-label-sm">
                {roleLabel}
              </span>
              <span className="inline-flex items-center px-3 py-1 rounded-full bg-tile-mint text-on-tile font-label text-label-sm">
                {campusTag}
              </span>
            </div>
          </div>
        </div>

        {/* Avatar Controls */}
        <div className="pt-4 border-t border-light-border dark:border-dark-border flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <span className="font-label text-label-sm text-light-on-surface dark:text-dark-on-surface">
              {isTa ? 'பட நிறம்' : 'Avatar Theme'}
            </span>
            {avatarUrl.trim() && (
              <button
                type="button"
                onClick={() => setAvatarUrl('')}
                className="font-label text-label-sm text-light-primary dark:text-dark-primary hover:underline"
              >
                {isTa ? 'எழுத்து சின்னத்தைப் பயன்படுத்து' : 'Use Initials'}
              </button>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            {AVATAR_TONES.map((tone) => (
              <button
                key={tone.id}
                type="button"
                onClick={() => {
                  setAvatarTone(tone.id);
                  setAvatarUrl('');
                }}
                aria-label={isTa ? tone.labelTa : tone.labelEn}
                className={`w-9 h-9 rounded-full ${tone.bg} flex items-center justify-center border-2 transition-transform ${
                  avatarTone === tone.id && !avatarUrl.trim()
                    ? 'border-light-primary scale-110'
                    : 'border-transparent hover:scale-105'
                }`}
              >
                {avatarTone === tone.id && !avatarUrl.trim() && (
                  <Icon name="check" className="text-body-md" />
                )}
              </button>
            ))}
          </div>

          <label className="flex flex-col gap-1 pt-1">
            <span className="font-label text-label-sm text-light-muted dark:text-dark-muted">
              {isTa ? 'சுயவிவரப் பட இணைப்பு (விருப்பம்)' : 'Profile Photo URL (optional)'}
            </span>
            <input
              type="url"
              value={avatarUrl}
              onChange={(e) => setAvatarUrl(e.target.value)}
              placeholder="https://..."
              className="px-3.5 py-2.5 rounded-input bg-light-background dark:bg-dark-background border border-light-border dark:border-dark-border font-body text-body-sm focus:outline-none focus:ring-2 focus:ring-light-primary"
            />
          </label>
        </div>

        <p className="font-body text-body-sm text-light-muted dark:text-dark-muted rounded-[16px] bg-light-surface-subtle dark:bg-dark-surface-subtle p-3 leading-snug">
          {appUser
            ? isTa
              ? 'உங்கள் பெயர் மற்றும் மொழி விருப்பம் வளாக தரவுத்தளத்தில் உடனடியாக சேமிக்கப்படும்.'
              : 'Your full name and language preference sync directly to your campus account.'
            : isTa
              ? 'மாற்றங்கள் உங்கள் உலாவியில் உடனடியாக சேமிக்கப்பட்டு எல்லாப் பக்கங்களிலும் தோன்றும்.'
              : 'Demo mode: changes save immediately in your browser and update the header right away.'}
        </p>
      </section>

      {/* Right Column — Landscape Edit Form */}
      <section className="lg:col-span-8 rounded-[24px] bg-light-surface dark:bg-dark-surface border border-light-border dark:border-dark-border p-6 sm:p-8 flex flex-col gap-5 shadow-sm">
        <div>
          <h3 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
            {isTa ? 'அடிப்படை விவரங்கள்' : 'Account Details'}
          </h3>
          <p className="font-body text-body-sm text-light-muted dark:text-dark-muted mt-0.5">
            {isTa
              ? 'உங்கள் சுயவிவரப் பெயர், தொடர்பு எண், அறிமுகம் மற்றும் மொழியைப் புதுப்பிக்கவும்.'
              : 'Update your display name, contact details, short bio, and preferred language.'}
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-sm text-light-on-surface dark:text-dark-on-surface">
              {isTa ? 'முழு பெயர் *' : 'Full Name *'}
            </span>
            <input
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              maxLength={100}
              required
              placeholder={isTa ? 'உங்கள் முழு பெயர்' : 'Enter your full name'}
              className="px-4 py-3 rounded-input bg-light-background dark:bg-dark-background border border-light-border dark:border-dark-border font-body text-body-md focus:outline-none focus:ring-2 focus:ring-light-primary"
            />
          </label>

          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-sm text-light-on-surface dark:text-dark-on-surface">
              {isTa ? 'வளாக மின்னஞ்சல்' : 'Campus Email'}
            </span>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              disabled={Boolean(appUser)}
              placeholder="name@campus.edu.in"
              className="px-4 py-3 rounded-input bg-light-background dark:bg-dark-background border border-light-border dark:border-dark-border font-body text-body-md disabled:opacity-70 disabled:cursor-not-allowed focus:outline-none focus:ring-2 focus:ring-light-primary"
            />
          </label>

          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-sm text-light-on-surface dark:text-dark-on-surface">
              {isTa ? 'தொலைபேசி எண் (விருப்பம்)' : 'Phone Number (optional)'}
            </span>
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+91 98401 23456"
              className="px-4 py-3 rounded-input bg-light-background dark:bg-dark-background border border-light-border dark:border-dark-border font-body text-body-md focus:outline-none focus:ring-2 focus:ring-light-primary"
            />
          </label>

          <div className="flex flex-col gap-1.5">
            <span className="font-label text-label-sm text-light-on-surface dark:text-dark-on-surface">
              {isTa ? 'விருப்ப மொழி' : 'Preferred Language'}
            </span>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setPreferredLang('en')}
                className={`px-4 py-3 rounded-input border font-label text-label-sm transition-colors ${
                  preferredLang === 'en'
                    ? 'bg-light-primary text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary border-transparent'
                    : 'bg-light-background dark:bg-dark-background border-light-border dark:border-dark-border hover:bg-light-surface-subtle'
                }`}
              >
                English (EN)
              </button>
              <button
                type="button"
                onClick={() => setPreferredLang('ta')}
                className={`px-4 py-3 rounded-input border font-label text-label-sm transition-colors ${
                  preferredLang === 'ta'
                    ? 'bg-light-primary text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary border-transparent'
                    : 'bg-light-background dark:bg-dark-background border-light-border dark:border-dark-border hover:bg-light-surface-subtle'
                }`}
              >
                தமிழ் (TA)
              </button>
            </div>
          </div>
        </div>

        <label className="flex flex-col gap-1.5">
          <span className="font-label text-label-sm text-light-on-surface dark:text-dark-on-surface">
            {isTa ? 'சுருக்க அறிமுகம் / படிப்பு இலக்கு' : 'Short Bio / Study Goal'}
          </span>
          <textarea
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            rows={4}
            maxLength={320}
            placeholder={
              isTa
                ? 'உங்கள் ஆர்வங்கள், துறை அல்லது இந்த பருவத்தின் இலக்கை எழுதவும்...'
                : 'Share your interests, department focus, or goal for this semester...'
            }
            className="w-full px-4 py-3 rounded-input bg-light-background dark:bg-dark-background border border-light-border dark:border-dark-border font-body text-body-md focus:outline-none focus:ring-2 focus:ring-light-primary resize-y"
          />
          <span className="font-body text-body-sm text-light-muted dark:text-dark-muted text-right tabular-nums">
            {bio.length}/320
          </span>
        </label>

        {error && (
          <p className="font-body text-body-sm text-light-danger dark:text-dark-danger">
            {error}
          </p>
        )}

        <div className="pt-2 border-t border-light-border dark:border-dark-border flex flex-wrap items-center justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="px-6 py-2.5 rounded-full bg-light-surface-subtle dark:bg-dark-surface-subtle border border-light-border dark:border-dark-border font-label text-label-lg hover:opacity-90"
          >
            {isTa ? 'ரத்து செய்' : 'Cancel'}
          </button>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-7 py-2.5 rounded-full bg-light-primary text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary font-label text-label-lg hover:opacity-90 disabled:opacity-60"
          >
            <Icon name="save" className="text-title-md" />
            <span>
              {saving
                ? isTa
                  ? 'சேமிக்கிறது...'
                  : 'Saving...'
                : isTa
                  ? 'மாற்றங்களைச் சேமி'
                  : 'Save Changes'}
            </span>
          </button>
        </div>
      </section>
    </form>
  );
}
