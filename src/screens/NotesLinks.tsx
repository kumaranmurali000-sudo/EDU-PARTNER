import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Icon } from '../components/Icon';
import { useApp } from '../context/AppContext';
import { useAuth } from '../context/AuthContext';
import { authFetch } from '../lib/firebase';
import { UI_TEXT } from '../data/translations';
import { downloadBlankTemplatePdf, downloadDocumentPdf } from '../lib/pdfGenerator';

interface ApiNoteRow {
  id: number;
  title: string;
  summary: string;
  markdownBody: string;
  fileUrl: string | null;
  noteType: string;
  isDirectLink: boolean;
  courseCode: string;
  courseTitle: string;
  saved: boolean;
}

interface NotesPayload {
  items: ApiNoteRow[];
  directLinks: ApiNoteRow[];
  savedCount: number;
  linksCount: number;
}

function isSafeHttpUrl(url: string | null | undefined): boolean {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function NotesLinks() {
  const {
    language,
    courseNotes,
    setCourseNotes,
    directLinks,
    setDirectLinks,
    searchQuery,
    showToast,
  } = useApp();
  const { appUser } = useAuth();
  const queryClient = useQueryClient();
  const t = UI_TEXT[language];
  const isTa = language === 'ta';
  const [filter, setFilter] = useState<'all' | 'saved' | 'CS301' | 'CS304' | 'CS307'>('all');
  const [showAddLink, setShowAddLink] = useState(false);
  const [linkTitle, setLinkTitle] = useState('');
  const [linkUrl, setLinkUrl] = useState('');
  const [linkError, setLinkError] = useState<string | null>(null);

  const notesQuery = useQuery({
    queryKey: ['notes', filter, appUser?.uid ?? 'anon'],
    enabled: Boolean(appUser),
    queryFn: async () => {
      const params = new URLSearchParams();
      if (filter === 'saved') params.set('saved', 'true');
      else if (filter !== 'all') params.set('course', filter);
      const res = await authFetch(`/api/v1/notes?${params.toString()}`);
      if (!res.ok) throw new Error('Unable to load notes.');
      return (await res.json()) as NotesPayload;
    },
  });

  const bookmarkMutation = useMutation({
    mutationFn: async (noteId: number) => {
      const res = await authFetch(`/api/v1/notes/${noteId}/bookmark`, { method: 'POST' });
      if (!res.ok) throw new Error('Unable to toggle bookmark.');
      return res.json();
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['notes'] }),
  });

  const bookmarkAllMutation = useMutation({
    mutationFn: async () => {
      const res = await authFetch('/api/v1/notes/bookmark-all', { method: 'POST' });
      if (!res.ok) throw new Error('Unable to save all notes.');
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notes'] });
      showToast(isTa ? 'அனைத்து பாடக் குறிப்புகளும் சேமிக்கப்பட்டன.' : 'All course notes bookmarked.');
    },
  });

  const addLinkMutation = useMutation({
    mutationFn: async ({ title, url }: { title: string; url: string }) => {
      const res = await authFetch('/api/v1/notes/links', {
        method: 'POST',
        body: JSON.stringify({ title, url }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => null);
        throw new Error(err?.error?.message || 'Unable to save link.');
      }
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notes'] });
      setLinkTitle('');
      setLinkUrl('');
      setLinkError(null);
      setShowAddLink(false);
      showToast(
        isTa
          ? 'நேரடி படிப்பு இணைப்பு PostgreSQL இல் சேமிக்கப்பட்டது.'
          : 'Direct study link saved to PostgreSQL.',
      );
    },
    onError: (err) => setLinkError(err instanceof Error ? err.message : isTa ? 'தவறான இணைப்பு.' : 'Invalid link.'),
  });

  const visibleNotes = appUser
    ? (notesQuery.data?.items ?? []).filter(
        (n) =>
          !searchQuery.trim() ||
          n.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
          n.courseCode.toLowerCase().includes(searchQuery.toLowerCase()) ||
          n.summary.toLowerCase().includes(searchQuery.toLowerCase()),
      )
    : courseNotes
        .filter((n) => {
          const matchesFilter =
            filter === 'all' || (filter === 'saved' ? n.saved : n.course === filter);
          const matchesSearch =
            !searchQuery.trim() ||
            n.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
            n.course.toLowerCase().includes(searchQuery.toLowerCase()) ||
            n.unitMeta.toLowerCase().includes(searchQuery.toLowerCase());
          return matchesFilter && matchesSearch;
        })
        .map((n, idx) => ({
          id: idx + 1,
          localId: n.id,
          title: n.title,
          summary: n.unitMeta,
          markdownBody: n.content,
          fileUrl: null,
          noteType: n.format,
          isDirectLink: false,
          courseCode: n.course,
          courseTitle: n.course,
          saved: n.saved,
        }));

  const visibleLinks = appUser
    ? (notesQuery.data?.directLinks ?? []).map((l) => ({
        id: String(l.id),
        title: l.title,
        meta: l.summary,
        url: isSafeHttpUrl(l.fileUrl) ? l.fileUrl! : '#',
      }))
    : directLinks;

  const savedCount = appUser
    ? notesQuery.data?.savedCount ?? 0
    : courseNotes.filter((n) => n.saved).length;

  const toggleSave = (note: { id: number; localId?: string }) => {
    if (appUser) {
      bookmarkMutation.mutate(note.id);
    } else if (note.localId) {
      setCourseNotes((prev) =>
        prev.map((n) => (n.id === note.localId ? { ...n, saved: !n.saved } : n)),
      );
    }
  };

  const saveAll = () => {
    if (appUser) {
      bookmarkAllMutation.mutate();
    } else {
      setCourseNotes((prev) => prev.map((n) => ({ ...n, saved: true })));
      showToast(
        isTa
          ? 'அனைத்து குறிப்புகளும் ஆஃப்லைன் பயிற்சிக்குச் சேமிக்கப்பட்டன.'
          : 'All course notes bookmarked for offline prep.',
      );
    }
  };

  const downloadNote = (title: string, content: string, courseCode?: string) => {
    downloadDocumentPdf({
      title,
      subtitle: courseCode ? `${courseCode} • Course Note Sheet` : 'Course Note Sheet',
      meta: [courseCode ? `Course: ${courseCode}` : 'Edu Partner', `Exported: ${new Date().toLocaleDateString('en-IN')}`],
      content,
      filename: `${courseCode ? `${courseCode}_` : ''}${title}`,
    });
    showToast(isTa ? `${title} PDF ஆகப் பதிவிறக்கம் செய்யப்பட்டது.` : `Downloaded ${title} as PDF.`);
  };

  const handleAddLink = (e: React.FormEvent) => {
    e.preventDefault();
    setLinkError(null);
    if (!linkTitle.trim() || !linkUrl.trim()) {
      setLinkError(isTa ? 'தலைப்பு மற்றும் URL இரண்டையும் உள்ளிடவும்.' : 'Please enter both a title and URL.');
      return;
    }
    const normalizedUrl = /^https?:\/\//i.test(linkUrl.trim())
      ? linkUrl.trim()
      : `https://${linkUrl.trim()}`;
    if (!isSafeHttpUrl(normalizedUrl)) {
      setLinkError(isTa ? 'http:// அல்லது https:// இணைப்புகள் மட்டுமே அனுமதிக்கப்படும்.' : 'Only http:// or https:// URLs are allowed.');
      return;
    }
    if (appUser) {
      addLinkMutation.mutate({ title: linkTitle.trim(), url: normalizedUrl });
    } else {
      setDirectLinks((prev) => [
        {
          id: `l-${Date.now()}`,
          title: linkTitle.trim(),
          meta: `${new URL(normalizedUrl).hostname} • ${isTa ? 'முன்னோட்ட இணைப்பு' : 'Preview link'}`,
          url: normalizedUrl,
        },
        ...prev,
      ]);
      setLinkTitle('');
      setLinkUrl('');
      setShowAddLink(false);
      showToast(isTa ? 'நேரடி படிப்பு இணைப்பு உள்ளூரில் சேர்க்கப்பட்டது.' : 'Direct study link added locally.');
    }
  };

  return (
    <>
      <section className="flex flex-col sm:flex-row sm:items-center justify-between gap-base">
        <div className="flex flex-col gap-xs">
          <h1 className="font-display text-display-lg text-light-on-background dark:text-dark-on-background">
            {t.notesTitle}
          </h1>
          <p className="font-body text-body-md text-light-muted dark:text-dark-muted">
            {t.notesSub}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-xs p-1 rounded-full bg-light-surface-subtle dark:bg-dark-surface-subtle border border-light-border dark:border-dark-border self-start">
          {(['all', 'saved', 'CS301', 'CS304', 'CS307'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setFilter(tab)}
              className={`px-md py-xs rounded-full font-label text-label-sm whitespace-nowrap transition-colors ${
                filter === tab
                  ? 'bg-light-primary text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary'
                  : 'text-light-on-surface-subtle dark:text-dark-on-surface-subtle'
              }`}
            >
              {tab === 'all' ? (isTa ? 'அனைத்தும்' : 'All') : tab === 'saved' ? (isTa ? 'சேமித்தவை' : 'Saved') : tab}
            </button>
          ))}
        </div>
      </section>

      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-xl">
        <article className="rounded-card bg-tile-lavender text-on-tile p-lg flex flex-col gap-sm">
          <div className="flex items-center justify-between">
            <span className="font-label text-label-sm">{isTa ? 'சேமித்த குறிப்புகள்' : 'Saved Notes'}</span>
            <Icon name="bookmark" className="text-title-md" />
          </div>
          <span className="font-display text-display-lg tabular-nums">{savedCount}</span>
          <span className="font-body text-body-sm">
            {isTa ? 'விரைவு மீள்பார்வைக்கு சேமித்தது' : 'Bookmarked for quick revision'}
          </span>
        </article>
        <article className="rounded-card bg-tile-sky text-on-tile p-lg flex flex-col gap-sm">
          <div className="flex items-center justify-between">
            <span className="font-label text-label-sm">{isTa ? 'நேரடி இணைப்புகள்' : 'Direct Links'}</span>
            <Icon name="link" className="text-title-md" />
          </div>
          <span className="font-display text-display-lg tabular-nums">{visibleLinks.length}</span>
          <span className="font-body text-body-sm">
            {isTa ? 'சரிபார்க்கப்பட்ட படிப்பு வளங்கள்' : 'Verified study resources'}
          </span>
        </article>
        <article className="rounded-card bg-tile-mint text-on-tile p-lg flex flex-col gap-sm">
          <div className="flex items-center justify-between">
            <span className="font-label text-label-sm">{isTa ? 'தெரியும் அலகுகள்' : 'Visible Units'}</span>
            <Icon name="folder_open" className="text-title-md" />
          </div>
          <span className="font-display text-display-lg tabular-nums">{visibleNotes.length}</span>
          <span className="font-body text-body-sm">
            {isTa ? 'வடிப்பானுக்குப் பொருந்துபவை' : 'Matching active filter'}
          </span>
        </article>
        <article className="rounded-card bg-tile-peach text-on-tile p-lg flex flex-col gap-sm">
          <div className="flex items-center justify-between">
            <span className="font-label text-label-sm">{isTa ? 'சேமிப்பு நிலை' : 'Storage Mode'}</span>
            <Icon name="cloud_done" className="text-title-md" />
          </div>
          <span className="font-display text-display-lg">
            {appUser ? (isTa ? 'ஒத்திசைவு' : 'Synced') : isTa ? 'உள்ளூர்' : 'Local'}
          </span>
          <span className="font-body text-body-sm">
            {appUser
              ? isTa
                ? 'PostgreSQL புக்மார்க்குகள்'
                : 'PostgreSQL bookmarks'
              : isTa
                ? 'முன்னோட்ட நிலை'
                : 'Preview mode'}
          </span>
        </article>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-xl items-start">
        <article className="lg:col-span-7 rounded-card bg-light-surface dark:bg-dark-surface border border-light-border dark:border-dark-border p-xl shadow-sm flex flex-col gap-base">
          <header className="flex flex-wrap items-center justify-between gap-sm">
            <div className="flex flex-col">
              <h2 className="font-headline text-headline-md">
                {isTa ? 'பாடக் குறிப்புகள் & அலகுகள்' : 'Course Notes & Units'}
              </h2>
              <span className="font-body text-body-sm text-light-muted dark:text-dark-muted">
                {isTa ? 'PDF தாள்களை சேமிக்கவும் அல்லது பதிவிறக்கவும்' : 'Bookmark or download PDF sheets'}
              </span>
            </div>
            <button
              type="button"
              onClick={saveAll}
              disabled={bookmarkAllMutation.isPending}
              className="inline-flex items-center gap-xs px-md py-xs rounded-full bg-light-surface-subtle dark:bg-dark-surface-subtle border border-light-border dark:border-dark-border font-label text-label-sm hover:bg-light-primary-accent/40 disabled:opacity-60"
            >
              <Icon name="bookmarks" className="text-body-sm" />
              <span>{isTa ? 'அனைத்தையும் சேமி' : 'Save All Notes'}</span>
            </button>
          </header>

          {appUser && notesQuery.isLoading ? (
            <div className="py-xl text-center text-light-muted dark:text-dark-muted font-body text-body-sm">
              {isTa ? 'பாடக் குறிப்புகள் ஏற்றப்படுகின்றன...' : 'Loading course notes...'}
            </div>
          ) : appUser && notesQuery.isError ? (
            <div className="rounded-input border border-light-error/40 bg-light-error/10 text-light-error px-md py-md flex items-center justify-between">
              <span className="font-body text-body-sm">
                {isTa ? 'குறிப்புகளை ஏற்ற முடியவில்லை.' : 'Could not load notes.'}
              </span>
              <button type="button" onClick={() => notesQuery.refetch()} className="font-label text-label-sm underline">
                {isTa ? 'மீண்டும் முயற்சி செய்' : 'Retry'}
              </button>
            </div>
          ) : visibleNotes.length === 0 ? (
            <div className="py-xl text-center flex flex-col items-center gap-3 text-light-muted dark:text-dark-muted font-body text-body-sm">
              <span>
                {isTa ? 'இந்த வடிப்பானுக்குப் பொருந்தும் குறிப்புகள் இல்லை.' : 'No notes match this filter yet.'}
              </span>
              <button
                type="button"
                onClick={() => {
                  downloadBlankTemplatePdf(
                    filter === 'all' || filter === 'saved' ? 'Course Notes Sheet' : `${filter} Notes Sheet`,
                    'Blank printable course note PDF',
                    `EduPartner_${filter}_Notes_Template`,
                    ['Student Name', 'Course', 'Unit / Topic', 'Date'],
                  );
                  showToast(isTa ? 'வெற்று குறிப்பு PDF பதிவிறக்கப்பட்டது.' : 'Blank note PDF downloaded.');
                }}
                className="inline-flex items-center gap-xs px-md py-xs rounded-full bg-light-primary text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary font-label text-label-sm hover:opacity-90"
              >
                <Icon name="picture_as_pdf" className="text-body-sm" />
                <span>{isTa ? 'வெற்று குறிப்பு PDF பதிவிறக்கு' : 'Download Blank Note PDF'}</span>
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-light-border dark:border-dark-border text-light-muted dark:text-dark-muted font-label text-label-sm">
                    <th className="py-sm pr-md">{isTa ? 'குறிப்பு தலைப்பு' : 'Note Title'}</th>
                    <th className="hidden sm:table-cell py-sm pr-md">{isTa ? 'பாடம்' : 'Course'}</th>
                    <th className="hidden md:table-cell py-sm pr-md">{isTa ? 'வகை' : 'Type'}</th>
                    <th className="py-sm text-right">{isTa ? 'சேமி & பதிவிறக்கு' : 'Save & Download'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-light-border dark:divide-dark-border font-body text-body-md">
                  {visibleNotes.map((note) => (
                    <tr key={note.id}>
                      <td className="py-md pr-md">
                        <div className="flex flex-col">
                          <span className="font-label text-label-lg">{note.title}</span>
                          <span className="font-body text-body-sm text-light-muted dark:text-dark-muted">
                            {note.summary}
                          </span>
                        </div>
                      </td>
                      <td className="hidden sm:table-cell py-md pr-md font-label text-label-sm">
                        {note.courseCode}
                      </td>
                      <td className="hidden md:table-cell py-md pr-md font-body text-body-sm text-light-muted dark:text-dark-muted whitespace-nowrap capitalize">
                        {note.noteType}
                      </td>
                      <td className="py-md text-right">
                        <div className="inline-flex items-center gap-xs">
                          <button
                            type="button"
                            onClick={() => toggleSave(note)}
                            className={`inline-flex items-center gap-xs px-sm py-xs rounded-full font-label text-label-sm whitespace-nowrap transition-colors ${
                              note.saved
                                ? 'bg-tile-lavender text-on-tile'
                                : 'bg-light-surface-subtle dark:bg-dark-surface-subtle border border-light-border dark:border-dark-border'
                            }`}
                          >
                            <Icon
                              name={note.saved ? 'bookmark' : 'bookmark_border'}
                              className="text-body-sm"
                            />
                            <span>{note.saved ? (isTa ? 'சேமித்தது' : 'Saved') : isTa ? 'சேமி' : 'Save'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => downloadNote(note.title, note.markdownBody, note.courseCode)}
                            className="inline-flex items-center gap-xs px-sm py-xs rounded-full bg-light-primary text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary font-label text-label-sm whitespace-nowrap hover:opacity-90"
                          >
                            <Icon name="picture_as_pdf" className="text-body-sm" />
                            <span className="hidden sm:inline">{isTa ? 'PDF' : 'PDF'}</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </article>

        <div className="lg:col-span-5 flex flex-col gap-xl">
          <article className="rounded-card bg-light-surface dark:bg-dark-surface border border-light-border dark:border-dark-border p-xl shadow-sm flex flex-col gap-base">
            <header className="flex items-center justify-between gap-sm">
              <div className="flex items-center gap-xs">
                <Icon name="add_link" className="text-title-md text-light-primary dark:text-dark-primary" />
                <h2 className="font-headline text-headline-md">
                  {isTa ? 'நேரடி இணைப்புகள்' : 'Direct Links'}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => {
                  setShowAddLink((v) => !v);
                  setLinkError(null);
                }}
                className="px-md py-xs rounded-full bg-light-primary text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary font-label text-label-sm"
              >
                {showAddLink ? (isTa ? 'ரத்து' : 'Cancel') : isTa ? 'சேர்' : 'Add'}
              </button>
            </header>

            {showAddLink && (
              <form onSubmit={handleAddLink} className="flex flex-col gap-sm pb-sm border-b border-light-border dark:border-dark-border">
                <input
                  type="text"
                  value={linkTitle}
                  onChange={(e) => setLinkTitle(e.target.value)}
                  placeholder={isTa ? 'வளத்தின் தலைப்பு (எ.கா. MDN CIDR வழிகாட்டி)' : 'Resource title (e.g. MDN CIDR Guide)'}
                  className="rounded-input border border-light-border dark:border-dark-border bg-light-background dark:bg-dark-background px-md py-sm font-body text-body-sm focus:border-light-primary focus:outline-none"
                />
                <input
                  type="text"
                  value={linkUrl}
                  onChange={(e) => setLinkUrl(e.target.value)}
                  placeholder="URL (https://...)"
                  className="rounded-input border border-light-border dark:border-dark-border bg-light-background dark:bg-dark-background px-md py-sm font-body text-body-sm focus:border-light-primary focus:outline-none"
                />
                {linkError && (
                  <span className="font-body text-body-sm text-light-error">{linkError}</span>
                )}
                <button
                  type="submit"
                  disabled={addLinkMutation.isPending}
                  className="py-xs rounded-full bg-light-primary text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary font-label text-label-sm disabled:opacity-60"
                >
                  {isTa ? 'இணைப்பைச் சேமி' : 'Save Link'}
                </button>
              </form>
            )}

            <div className="flex flex-col gap-sm">
              {visibleLinks.map((link) => (
                <a
                  key={link.id}
                  href={isSafeHttpUrl(link.url) ? link.url : '#'}
                  target={isSafeHttpUrl(link.url) ? '_blank' : undefined}
                  rel={isSafeHttpUrl(link.url) ? 'noopener noreferrer' : undefined}
                  className="rounded-lg bg-light-surface-subtle dark:bg-dark-surface-subtle border border-light-border dark:border-dark-border p-md flex items-center justify-between gap-sm hover:border-light-primary dark:hover:border-dark-primary transition-colors"
                >
                  <div className="flex flex-col min-w-0">
                    <span className="font-label text-label-sm truncate">{link.title}</span>
                    <span className="font-body text-body-sm text-light-muted dark:text-dark-muted truncate">
                      {link.meta}
                    </span>
                  </div>
                  <Icon name="open_in_new" className="text-title-md text-light-primary dark:text-dark-primary shrink-0" />
                </a>
              ))}
            </div>
          </article>

          <article className="rounded-card bg-light-surface-subtle dark:bg-dark-surface-subtle border border-light-border dark:border-dark-border p-lg flex items-start gap-md">
            <Icon name="auto_awesome" className="text-headline-md text-light-primary dark:text-dark-primary shrink-0" />
            <div className="flex flex-col gap-xs">
              <span className="font-title text-title-md">
                {isTa ? 'AI படிப்பு பரிந்துரை' : 'AI Study Pick'}
              </span>
              <p className="font-body text-body-sm text-pretty">
                {isTa ? (
                  <>
                    பருவ இறுதித் தேர்வுகளுக்கு முன் CS304 Deadlock குறிப்புகளை shortest-paths சுருக்கத்துடன் சேர்த்துப் படிப்பது மிகவும் பயனுள்ளதாக இருக்கும்.{' '}
                    <em>மதிப்பீடு மட்டுமே, உத்தரவாதம் அல்ல.</em>
                  </>
                ) : (
                  <>
                    Reviewing CS304 Deadlock notes alongside the shortest-paths summary pairs well
                    ahead of end-semesters. <em>Estimate, not a guarantee.</em>
                  </>
                )}
              </p>
            </div>
          </article>
        </div>
      </div>
    </>
  );
}
