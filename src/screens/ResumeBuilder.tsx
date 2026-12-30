import React, { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Save, Printer, History, Plus, Trash2, Sparkles } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useApp } from '../context/AppContext';
import { authFetch } from '../lib/firebase';
import { downloadResumePdf } from '../lib/pdfGenerator';

interface ResumeProject {
  title: string;
  stack: string;
  impact: string;
}

interface ResumePayload {
  resume: {
    id: number;
    fullName: string;
    headline: string;
    email: string;
    phone: string;
    githubUrl: string;
    linkedinUrl: string;
    targetRole: string;
    summary: string;
    skillsJson: string[];
    projectsJson: ResumeProject[];
    atsScore: number;
  };
  versions: Array<{ id: number; versionNumber: number; label: string }>;
}

export const ResumeBuilder: React.FC = () => {
  const { isAuthenticated } = useAuth();
  const { navigate, language } = useApp();
  const isTa = language === 'ta';
  const queryClient = useQueryClient();

  const { data, isLoading } = useQuery<ResumePayload>({
    queryKey: ['resume'],
    queryFn: async () => {
      const res = await authFetch('/api/v1/resume');
      if (!res.ok) throw new Error('Unable to load resume');
      return res.json();
    },
    enabled: isAuthenticated,
  });

  const [fullName, setFullName] = useState('Aarav Krishnan');
  const [headline, setHeadline] = useState('Final-Year Computer Science Student');
  const [email, setEmail] = useState('student@edupredict.edu');
  const [phone, setPhone] = useState('+91 98765 43210');
  const [githubUrl, setGithubUrl] = useState('https://github.com/aarav-campus');
  const [linkedinUrl, setLinkedinUrl] = useState('');
  const [targetRole, setTargetRole] = useState('Software Engineer Intern');
  const [summary, setSummary] = useState(
    'Curious undergraduate focused on full-stack web engineering, machine learning fundamentals, and collaborative campus projects.',
  );
  const [skillsText, setSkillsText] = useState('TypeScript, React, Python, SQL, Machine Learning');
  const [projects, setProjects] = useState<ResumeProject[]>([
    {
      title: 'Smart Campus Study Planner',
      stack: 'React, TypeScript, PostgreSQL',
      impact: 'Helped peers organize daily study blocks and track exam timelines.',
    },
  ]);
  const [atsScore, setAtsScore] = useState(82);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (data?.resume) {
      const r = data.resume;
      setFullName(r.fullName);
      setHeadline(r.headline || '');
      setEmail(r.email);
      setPhone(r.phone || '');
      setGithubUrl(r.githubUrl || '');
      setLinkedinUrl(r.linkedinUrl || '');
      setTargetRole(r.targetRole);
      setSummary(r.summary || '');
      setSkillsText((r.skillsJson ?? []).join(', '));
      setProjects(r.projectsJson?.length ? r.projectsJson : []);
      setAtsScore(r.atsScore);
    }
  }, [data?.resume]);

  const parsedSkills = skillsText
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  const saveMutation = useMutation({
    mutationFn: async () => {
      const res = await authFetch('/api/v1/resume', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName,
          headline,
          email,
          phone,
          githubUrl,
          linkedinUrl,
          targetRole,
          summary,
          skillsJson: parsedSkills,
          projectsJson: projects.filter((p) => p.title.trim().length > 0),
        }),
      });
      if (!res.ok) throw new Error('Unable to save resume.');
      return res.json() as Promise<{ resume: ResumePayload['resume'] }>;
    },
    onSuccess: (res) => {
      setAtsScore(res.resume.atsScore);
      setNotice(`Saved! Updated ATS readiness score: ${res.resume.atsScore}%`);
      queryClient.invalidateQueries({ queryKey: ['resume'] });
      queryClient.invalidateQueries({ queryKey: ['placement', 'drives'] });
      setTimeout(() => setNotice(null), 3500);
    },
  });

  const checkpointMutation = useMutation({
    mutationFn: async () => {
      const res = await authFetch('/api/v1/resume/versions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          label: `${targetRole} Snapshot`,
          note: `Saved with ${parsedSkills.length} skills`,
        }),
      });
      if (!res.ok) throw new Error('Unable to save version.');
      return res.json();
    },
    onSuccess: () => {
      setNotice('Checkpoint saved to Version History.');
      queryClient.invalidateQueries({ queryKey: ['resume'] });
      setTimeout(() => setNotice(null), 3500);
    },
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 print:hidden">
        <div>
          <h1 className="font-display text-2xl font-bold text-ink">
            {isTa ? 'விண்ணப்ப உருவாக்கி (Resume)' : 'Resume Builder'}
          </h1>
          <p className="text-sm text-ink-muted mt-1">
            {isTa
              ? 'நேரடி முன்னோட்டம், திறன்கள் மற்றும் ATS மதிப்பெண்ணுடன் உங்கள் விண்ணப்பத்தை உருவாக்குங்கள்.'
              : 'Edit your profile with a live preview, synced placement skills, ATS readiness score, and PDF export.'}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => navigate('version-history')}
            className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface px-4 py-2 text-xs font-semibold text-ink hover:bg-brand-soft"
          >
            <History className="w-3.5 h-3.5" />
            {isTa ? 'பதிப்பு வரலாறு' : 'Version History'}
          </button>
          <button
            type="button"
            onClick={() => {
              downloadResumePdf({
                fullName,
                headline,
                targetRole,
                email,
                phone,
                githubUrl,
                linkedinUrl,
                summary,
                skills: parsedSkills,
                projects,
                atsScore,
              });
              setNotice(isTa ? 'உங்கள் விண்ணப்பம் PDF ஆகப் பதிவிறக்கப்பட்டது.' : 'Resume downloaded as a PDF file.');
              setTimeout(() => setNotice(null), 3500);
            }}
            className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface px-4 py-2 text-xs font-semibold text-ink hover:bg-brand-soft"
          >
            <Printer className="w-3.5 h-3.5" />
            {isTa ? 'PDF ஏற்றுமதி' : 'Export PDF'}
          </button>
        </div>
      </div>

      {notice && (
        <div className="rounded-[14px] border border-emerald-200 bg-emerald-50 dark:bg-emerald-950/30 px-4 py-3 text-xs font-semibold text-emerald-800 dark:text-emerald-200 print:hidden">
          {notice}
        </div>
      )}

      {isAuthenticated && isLoading ? (
        <div className="h-80 animate-pulse rounded-[20px] bg-surface border border-border" />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="rounded-[20px] bg-surface border border-border p-6 shadow-sm space-y-4 print:hidden">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base font-bold text-ink">
                {isTa ? 'சுயவிவர விவரங்கள்' : 'Resume Details'}
              </h2>
              <span className="inline-flex items-center gap-1 rounded-full bg-brand-soft text-brand px-3 py-1 text-xs font-bold">
                <Sparkles className="w-3.5 h-3.5" />
                ATS {atsScore}%
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder={isTa ? 'முழுப் பெயர்' : 'Full Name'} className="rounded-[12px] border border-border bg-bg px-3 py-2 text-sm text-ink" />
              <input value={targetRole} onChange={(e) => setTargetRole(e.target.value)} placeholder={isTa ? 'இலக்குப் பதவி' : 'Target Role'} className="rounded-[12px] border border-border bg-bg px-3 py-2 text-sm text-ink" />
              <input value={email} onChange={(e) => setEmail(e.target.value)} placeholder={isTa ? 'மின்னஞ்சல்' : 'Email'} className="rounded-[12px] border border-border bg-bg px-3 py-2 text-sm text-ink" />
              <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder={isTa ? 'தொலைபேசி' : 'Phone'} className="rounded-[12px] border border-border bg-bg px-3 py-2 text-sm text-ink" />
              <input value={githubUrl} onChange={(e) => setGithubUrl(e.target.value)} placeholder="GitHub URL" className="rounded-[12px] border border-border bg-bg px-3 py-2 text-sm text-ink" />
              <input value={linkedinUrl} onChange={(e) => setLinkedinUrl(e.target.value)} placeholder="LinkedIn URL" className="rounded-[12px] border border-border bg-bg px-3 py-2 text-sm text-ink" />
            </div>

            <input value={headline} onChange={(e) => setHeadline(e.target.value)} placeholder={isTa ? 'தலைப்பு' : 'Headline'} className="w-full rounded-[12px] border border-border bg-bg px-3 py-2 text-sm text-ink" />
            <textarea rows={3} value={summary} onChange={(e) => setSummary(e.target.value)} placeholder={isTa ? 'சுயவிவரச் சுருக்கம்' : 'Professional Summary'} className="w-full rounded-[12px] border border-border bg-bg p-3 text-sm text-ink" />
            <div>
              <label className="block text-xs font-semibold text-ink-muted mb-1">
                {isTa ? 'திறன்கள் (கமாவால் பிரிக்கப்பட்டவை, வேலைவாய்ப்பு மையத்துடன் இணைக்கப்படும்)' : 'Skills (comma-separated, synced to Placement Hub)'}
              </label>
              <input value={skillsText} onChange={(e) => setSkillsText(e.target.value)} className="w-full rounded-[12px] border border-border bg-bg px-3 py-2 text-sm text-ink" />
            </div>

            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-ink-muted">{isTa ? 'திட்டங்கள்' : 'Projects'}</label>
                <button
                  type="button"
                  onClick={() => setProjects((prev) => [...prev, { title: '', stack: '', impact: '' }])}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-brand"
                >
                  <Plus className="w-3.5 h-3.5" /> {isTa ? 'திட்டம் சேர்' : 'Add Project'}
                </button>
              </div>
              {projects.map((p, idx) => (
                <div key={idx} className="rounded-[14px] border border-border bg-bg/50 p-3 space-y-2">
                  <div className="flex gap-2">
                    <input
                      value={p.title}
                      onChange={(e) =>
                        setProjects((prev) => prev.map((item, i) => (i === idx ? { ...item, title: e.target.value } : item)))
                      }
                      placeholder={isTa ? 'திட்டத்தின் தலைப்பு' : 'Project title'}
                      className="flex-1 rounded-[10px] border border-border bg-surface px-2.5 py-1.5 text-xs text-ink"
                    />
                    <button
                      type="button"
                      onClick={() => setProjects((prev) => prev.filter((_, i) => i !== idx))}
                      aria-label={isTa ? 'திட்டத்தை நீக்கு' : 'Remove project'}
                      className="text-ink-muted hover:text-ink p-1"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <input
                    value={p.stack}
                    onChange={(e) =>
                      setProjects((prev) => prev.map((item, i) => (i === idx ? { ...item, stack: e.target.value } : item)))
                    }
                    placeholder={isTa ? 'தொழில்நுட்பங்கள்' : 'Tech stack'}
                    className="w-full rounded-[10px] border border-border bg-surface px-2.5 py-1.5 text-xs text-ink"
                  />
                  <input
                    value={p.impact}
                    onChange={(e) =>
                      setProjects((prev) => prev.map((item, i) => (i === idx ? { ...item, impact: e.target.value } : item)))
                    }
                    placeholder={isTa ? 'முக்கிய விளைவு அல்லது தாக்கம்' : 'Key outcome or impact'}
                    className="w-full rounded-[10px] border border-border bg-surface px-2.5 py-1.5 text-xs text-ink"
                  />
                </div>
              ))}
            </div>

            <div className="flex flex-wrap gap-2 pt-2">
              <button
                type="button"
                disabled={!isAuthenticated || saveMutation.isPending}
                onClick={() => saveMutation.mutate()}
                className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-full bg-brand text-white px-5 py-2.5 text-sm font-semibold hover:opacity-95 disabled:opacity-50"
              >
                <Save className="w-4 h-4" />
                {saveMutation.isPending
                  ? isTa
                    ? 'சேமிக்கிறது...'
                    : 'Saving...'
                  : isTa
                    ? 'சுயவிவரத்தைச் சேமி'
                    : 'Save Resume'}
              </button>
              <button
                type="button"
                disabled={!isAuthenticated || checkpointMutation.isPending}
                onClick={() => checkpointMutation.mutate()}
                className="rounded-full border border-border bg-bg px-4 py-2.5 text-xs font-semibold text-ink hover:bg-brand-soft disabled:opacity-50"
              >
                {isTa ? 'பதிப்பைச் சேமி' : 'Save Version'}
              </button>
            </div>
          </div>

          <div className="rounded-[20px] bg-white text-[#27213D] border border-border p-8 shadow-sm space-y-5">
            <div className="border-b border-[#E5DDF9] pb-4">
              <h2 className="font-display text-2xl font-bold">{fullName}</h2>
              <p className="text-sm font-medium text-[#7C5CD6]">{targetRole}</p>
              <p className="text-xs text-[#625B78] mt-1">
                {email} {phone ? `· ${phone}` : ''} {githubUrl ? `· ${githubUrl}` : ''}
              </p>
            </div>

            <div>
              <h3 className="text-xs uppercase tracking-wider font-bold text-[#7C5CD6] mb-1.5">
                {isTa ? 'சுருக்கம்' : 'Summary'}
              </h3>
              <p className="text-sm leading-relaxed text-[#27213D]">{summary}</p>
            </div>

            <div>
              <h3 className="text-xs uppercase tracking-wider font-bold text-[#7C5CD6] mb-2">
                {isTa ? 'தொழில்நுட்பத் திறன்கள்' : 'Technical Skills'}
              </h3>
              <div className="flex flex-wrap gap-1.5">
                {parsedSkills.map((sk) => (
                  <span key={sk} className="rounded-md bg-[#F1ECFE] border border-[#E5DDF9] px-2.5 py-1 text-xs font-semibold text-[#27213D]">
                    {sk}
                  </span>
                ))}
              </div>
            </div>

            <div>
              <h3 className="text-xs uppercase tracking-wider font-bold text-[#7C5CD6] mb-2">
                {isTa ? 'திட்டங்கள்' : 'Projects'}
              </h3>
              <div className="space-y-3">
                {projects.map((p, idx) => (
                  <div key={idx}>
                    <p className="text-sm font-bold text-[#27213D]">{p.title || (isTa ? 'தலைப்பில்லா திட்டம்' : 'Untitled Project')}</p>
                    {p.stack && <p className="text-xs font-medium text-[#625B78]">{p.stack}</p>}
                    {p.impact && <p className="text-xs text-[#27213D] mt-0.5">{p.impact}</p>}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
