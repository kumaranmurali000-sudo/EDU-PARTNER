import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Lock, HeartHandshake, Sparkles, PhoneCall } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useApp } from '../context/AppContext';
import { authFetch } from '../lib/firebase';

type MoodOption = 'calm' | 'focused' | 'motivated' | 'tired' | 'stressed';

interface CheckInRow {
  id: number;
  mood: MoodOption;
  energy: number;
  reflection: string;
  studyHoursToday: number;
  restHoursToday: number;
  createdAt: string;
}

const MOOD_LABELS: Record<MoodOption, { en: string; ta: string }> = {
  calm: { en: 'Calm', ta: 'அமைதி' },
  focused: { en: 'Focused', ta: 'கவனம்' },
  motivated: { en: 'Motivated', ta: 'உற்சாகம்' },
  tired: { en: 'Tired', ta: 'சோர்வு' },
  stressed: { en: 'Stressed', ta: 'மன அழுத்தம்' },
};

export const Wellbeing: React.FC = () => {
  const { isAuthenticated } = useAuth();
  const { language } = useApp();
  const isTa = language === 'ta';
  const queryClient = useQueryClient();

  const [mood, setMood] = useState<MoodOption>('calm');
  const [energy, setEnergy] = useState(4);
  const [studyHoursToday, setStudyHoursToday] = useState(4);
  const [restHoursToday, setRestHoursToday] = useState(7.5);
  const [reflection, setReflection] = useState('');
  const [notice, setNotice] = useState<string | null>(null);

  const { data, isLoading } = useQuery<{ items: CheckInRow[]; privacyNote: string }>({
    queryKey: ['wellbeing', 'checkins'],
    queryFn: async () => {
      const res = await authFetch('/api/v1/wellbeing/checkins');
      if (!res.ok) throw new Error('Unable to load check-ins');
      return res.json();
    },
    enabled: isAuthenticated,
  });

  const saveMutation = useMutation({
    mutationFn: async () => {
      const res = await authFetch('/api/v1/wellbeing/checkins', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mood, energy, studyHoursToday, restHoursToday, reflection }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json?.error?.message || json?.message || (isTa ? 'குறிப்பைச் சேமிக்க முடியவில்லை.' : 'Unable to save reflection.'));
      return json;
    },
    onSuccess: (res) => {
      setReflection('');
      setNotice(res.privacyNote || (isTa ? 'தனிப்பட்ட முறையில் சேமிக்கப்பட்டது.' : 'Saved privately.'));
      queryClient.invalidateQueries({ queryKey: ['wellbeing', 'checkins'] });
      setTimeout(() => setNotice(null), 4000);
    },
    onError: (err: Error) => setNotice(err.message),
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-ink">
          {isTa ? 'நலன் & சமநிலை' : 'Wellbeing & Balance'}
        </h1>
        <p className="text-sm text-ink-muted mt-1">
          {isTa
            ? 'உங்கள் ஆற்றல், படிப்பு-ஓய்வு சமநிலை மற்றும் வழிகாட்டி தொடர்புகளைப் பராமரிக்க ஒரு அமைதியான இடம்.'
            : 'A gentle space to check in on your energy, study-rest rhythm, and campus mentor contacts.'}
        </p>
      </div>

      <div className="rounded-[20px] border border-brand/25 bg-brand-soft p-4 flex items-start gap-3 text-sm text-ink">
        <Lock className="w-5 h-5 text-brand shrink-0 mt-0.5" />
        <div>
          <p className="font-semibold">
            {isTa ? 'உங்களுக்கு மட்டுமே தனிப்பட்டது' : 'Strictly private to you'}
          </p>
          <p className="text-xs text-ink-muted mt-0.5">
            {isTa
              ? 'மனநிலை பதிவுகள் உங்கள் மாணவர் கணக்கில் மட்டுமே தெரியும். இவை ஆசிரியர்களுக்கோ கணிப்புகளுக்கோ பயன்படுத்தப்படாது.'
              : 'Mood check-ins and reflections are visible only to your student account. They are never shared with faculty or admins and are never used in academic predictions.'}
          </p>
        </div>
      </div>

      {notice && (
        <div className="rounded-[14px] border border-emerald-200 bg-emerald-50 dark:bg-emerald-950/30 px-4 py-3 text-xs font-semibold text-emerald-800 dark:text-emerald-200">
          {notice}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!isAuthenticated) {
              setNotice(
                isTa
                  ? 'தனிப்பட்ட மனநிலை பதிவுகளைச் சேமிக்க உங்கள் மாணவர் கணக்கில் உள்நுழையவும்.'
                  : 'Sign in with your student account to save private mood check-ins.'
              );
              return;
            }
            saveMutation.mutate();
          }}
          className="lg:col-span-2 rounded-[20px] bg-surface border border-border p-6 shadow-sm space-y-5"
        >
          <h2 className="font-display text-base font-bold text-ink flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-brand" />
            {isTa ? 'தினசரி பதிவு' : 'Daily Check-In'}
          </h2>

          <div className="flex flex-wrap gap-2">
            {(Object.keys(MOOD_LABELS) as MoodOption[]).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setMood(m)}
                className={`rounded-full px-4 py-2 text-xs font-semibold border transition ${
                  mood === m
                    ? 'bg-brand text-white border-brand'
                    : 'bg-bg text-ink border-border hover:bg-brand-soft'
                }`}
              >
                {isTa ? MOOD_LABELS[m].ta : MOOD_LABELS[m].en}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <label className="text-xs font-semibold text-ink-muted">
              {isTa ? 'ஆற்றல் (1–5):' : 'Energy (1–5):'} <span className="text-ink">{energy}</span>
              <input
                type="range"
                min={1}
                max={5}
                value={energy}
                onChange={(e) => setEnergy(Number(e.target.value))}
                className="w-full accent-[#7C5CD6] mt-1.5"
              />
            </label>
            <label className="text-xs font-semibold text-ink-muted">
              {isTa ? 'இன்றைய படிப்பு நேரம்:' : 'Study hours today:'} <span className="text-ink">{studyHoursToday}{isTa ? ' ம' : 'h'}</span>
              <input
                type="range"
                min={0}
                max={14}
                step={0.5}
                value={studyHoursToday}
                onChange={(e) => setStudyHoursToday(Number(e.target.value))}
                className="w-full accent-[#7C5CD6] mt-1.5"
              />
            </label>
            <label className="text-xs font-semibold text-ink-muted">
              {isTa ? 'ஓய்வு / தூக்க நேரம்:' : 'Rest / sleep hours:'} <span className="text-ink">{restHoursToday}{isTa ? ' ம' : 'h'}</span>
              <input
                type="range"
                min={2}
                max={12}
                step={0.5}
                value={restHoursToday}
                onChange={(e) => setRestHoursToday(Number(e.target.value))}
                className="w-full accent-[#2563EB] mt-1.5"
              />
            </label>
          </div>

          <textarea
            rows={3}
            placeholder={
              isTa
                ? 'உங்களுக்கான விருப்பமான தனிப்பட்ட குறிப்பு (எ.கா. நடைப்பயிற்சிக்குப் பிறகு புத்துணர்ச்சியாக உணர்ந்தேன்)...'
                : 'Optional private note for yourself (e.g. felt refreshed after a short walk)...'
            }
            value={reflection}
            onChange={(e) => setReflection(e.target.value)}
            className="w-full rounded-[12px] border border-border bg-bg p-3 text-sm text-ink"
          />

          <button
            type="submit"
            disabled={saveMutation.isPending}
            className="rounded-full bg-brand text-white px-6 py-2.5 text-sm font-semibold hover:opacity-95 disabled:opacity-60"
          >
            {saveMutation.isPending
              ? isTa ? 'தனிப்பட்ட முறையில் சேமிக்கிறது...' : 'Saving privately...'
              : isTa ? 'தனிப்பட்ட பதிவைச் சேமி' : 'Save Private Check-In'}
          </button>
        </form>

        <div className="rounded-[20px] bg-surface border border-border p-6 shadow-sm space-y-4">
          <h2 className="font-display text-base font-bold text-ink flex items-center gap-2">
            <HeartHandshake className="w-4 h-4 text-brand" />
            {isTa ? 'வளாக வழிகாட்டி தொடர்புகள்' : 'Campus Mentor Contacts'}
          </h2>
          <div className="space-y-3 text-xs">
            <div className="rounded-[14px] border border-border bg-bg/60 p-3.5">
              <p className="font-bold text-ink">{isTa ? 'டாக்டர். கவிதா ராமன்' : 'Dr. Kavitha Raman'}</p>
              <p className="text-ink-muted">
                {isTa ? 'கல்வி வழிகாட்டி · CS துறை (அறை B-204)' : 'Academic Mentor · CS Dept (Cabin B-204)'}
              </p>
              <p className="text-brand font-semibold mt-1 inline-flex items-center gap-1">
                <PhoneCall className="w-3 h-3" />{' '}
                {isTa ? 'நீட்டிப்பு 2410 · செவ்வாய் & வியாழன், மதியம் 2–4' : 'Ext. 2410 · Tue & Thu, 2–4 PM'}
              </p>
            </div>
            <div className="rounded-[14px] border border-border bg-bg/60 p-3.5">
              <p className="font-bold text-ink">{isTa ? 'மாணவர் ஆலோசனை மையம்' : 'Student Counselling Cell'}</p>
              <p className="text-ink-muted">
                {isTa ? 'ரகசிய ஆதரவு · முதன்மை தொகுதி 108' : 'Confidential Support · Main Block 108'}
              </p>
              <p className="text-brand font-semibold mt-1 inline-flex items-center gap-1">
                <PhoneCall className="w-3 h-3" />{' '}
                {isTa ? 'நீட்டிப்பு 1100 · திங்கள்–சனி, காலை 9–மாலை 5' : 'Ext. 1100 · Mon–Sat, 9 AM–5 PM'}
              </p>
            </div>
          </div>
        </div>
      </div>

      {isAuthenticated && (
        <div className="rounded-[20px] bg-surface border border-border p-6 shadow-sm">
          <h2 className="font-display text-base font-bold text-ink mb-4">
            {isTa ? 'உங்கள் தனிப்பட்ட பதிவு வரலாறு' : 'Your Private Check-In History'}
          </h2>
          {isLoading ? (
            <div className="h-28 animate-pulse rounded-[14px] bg-bg" />
          ) : (data?.items ?? []).length === 0 ? (
            <p className="text-xs text-ink-muted">
              {isTa ? 'நீங்கள் சேமித்த பிறகு உங்கள் பதிவுகள் இங்கே தோன்றும்.' : 'Your check-ins will appear here once saved.'}
            </p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {(data?.items ?? []).map((item) => (
                <div key={item.id} className="rounded-[14px] border border-border bg-bg/50 p-4 text-xs space-y-1">
                  <div className="flex justify-between font-semibold">
                    <span className="text-brand capitalize">
                      {isTa ? MOOD_LABELS[item.mood]?.ta ?? item.mood : item.mood} ·{' '}
                      {isTa ? `ஆற்றல் ${item.energy}/5` : `Energy ${item.energy}/5`}
                    </span>
                    <span className="text-ink-muted">{new Date(item.createdAt).toLocaleDateString()}</span>
                  </div>
                  <p className="text-ink-muted">
                    {isTa
                      ? `படிப்பு: ${item.studyHoursToday} ம · ஓய்வு: ${item.restHoursToday} ம`
                      : `Study: ${item.studyHoursToday}h · Rest: ${item.restHoursToday}h`}
                  </p>
                  {item.reflection && <p className="text-ink pt-1">{item.reflection}</p>}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
