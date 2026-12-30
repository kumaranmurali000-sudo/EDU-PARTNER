import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Download, FileUp, FileText, Sparkles } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useApp } from '../context/AppContext';
import { authFetch } from '../lib/firebase';
import { downloadBlankTemplatePdf, downloadDocumentPdf } from '../lib/pdfGenerator';

interface DocRow {
  id: number;
  filename: string;
  pageCount: number;
  courseCode: string;
  courseTitle: string;
  createdAt: string;
}

export const SyllabusUpload: React.FC = () => {
  const { isAuthenticated } = useAuth();
  const { language } = useApp();
  const isTa = language === 'ta';
  const queryClient = useQueryClient();

  const [courseCode, setCourseCode] = useState('CS301');
  const [filename, setFilename] = useState('');
  const [contentText, setContentText] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);
  const [downloadingId, setDownloadingId] = useState<number | null>(null);

  const handleDownloadBlankTemplate = () => {
    downloadBlankTemplatePdf(
      `${courseCode} Syllabus & Lecture Notes`,
      'Blank printable handout template PDF',
      `EduPartner_${courseCode}_Blank_Template`,
      ['Course Code', 'Unit / Module', 'Faculty / Student', 'Date'],
    );
    setFeedback(isTa ? 'வெற்று PDF மாதிரி பதிவிறக்கப்பட்டது.' : 'Blank PDF template downloaded.');
  };

  const handleDownloadDocPdf = async (doc: DocRow) => {
    setDownloadingId(doc.id);
    try {
      const res = await authFetch(`/api/v1/tutor/documents/${doc.id}`);
      if (!res.ok) throw new Error('Unable to fetch document contents');
      const payload = (await res.json()) as {
        document: DocRow;
        chunks: Array<{ pageNumber: number; chunkText: string }>;
      };
      const text = (payload.chunks ?? [])
        .map((c) => `## Page ${c.pageNumber}\n${c.chunkText}`)
        .join('\n\n');
      downloadDocumentPdf({
        title: doc.filename,
        subtitle: `${doc.courseCode} · ${doc.courseTitle}`,
        meta: [`Pages: ${doc.pageCount}`, `Indexed: ${new Date(doc.createdAt).toLocaleDateString('en-IN')}`],
        content: text,
        filename: doc.filename,
      });
    } catch {
      downloadBlankTemplatePdf(
        doc.filename,
        `${doc.courseCode} · ${doc.courseTitle}`,
        doc.filename,
        ['Course Code', 'File Name', 'Page Count', 'Date'],
      );
    } finally {
      setDownloadingId(null);
    }
  };

  const { data, isLoading } = useQuery<{ items: DocRow[]; provider: string }>({
    queryKey: ['tutor', 'documents'],
    queryFn: async () => {
      const res = await authFetch('/api/v1/tutor/documents');
      if (!res.ok) throw new Error('Unable to load indexed documents');
      return res.json();
    },
    enabled: isAuthenticated,
  });

  const uploadMutation = useMutation({
    mutationFn: async () => {
      const res = await authFetch('/api/v1/tutor/documents', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          courseCode,
          filename: filename.trim() || `${courseCode}_notes.pdf`,
          contentText,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json?.error?.message || json?.message || (isTa ? 'பதிவேற்றம் தோல்வியடைந்தது' : 'Upload failed'));
      return json;
    },
    onSuccess: (res) => {
      setFeedback(
        isTa
          ? `AI ஆசிரியர் மேற்கோள்களுக்காக ${res.chunksIndexed} தேடக்கூடிய பகுதி(கள்) குறியிடப்பட்டன.`
          : `Indexed ${res.chunksIndexed} searchable passage(s) for AI Tutor citations.`,
      );
      setFilename('');
      setContentText('');
      queryClient.invalidateQueries({ queryKey: ['tutor', 'documents'] });
    },
    onError: (err: Error) => setFeedback(err.message),
  });

  const handleFilePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFilename(file.name);
    if (file.type.startsWith('text/') || file.name.endsWith('.md') || file.name.endsWith('.txt')) {
      const txt = await file.text();
      setContentText(txt.slice(0, 39000));
      setFeedback(
        isTa
          ? `${file.name} கோப்பிலிருந்து உரை ஏற்றப்பட்டது. சரிபார்த்து குறியிடவும்.`
          : `Loaded text from ${file.name}. Review and click Index Document.`,
      );
    } else {
      setFeedback(
        isTa
          ? `${file.name} தேர்ந்தெடுக்கப்பட்டது. பக்க மேற்கோள்களுக்காக முக்கிய வகுப்பு உரையைக் கீழே ஒட்டவும்.`
          : `Selected ${file.name}. Paste key lecture text below so the tutor can index page citations accurately.`,
      );
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-ink">
            {isTa ? 'பாடத்திட்டம் & வகுப்பு குறிப்பு பதிவேற்றம்' : 'Syllabus & Lecture Upload'}
          </h1>
          <p className="text-sm text-ink-muted mt-1">
            {isTa
              ? 'AI ஆசிரியர் அரட்டையில் சரியான பக்க எண்கள் மற்றும் பகுதிகளை மேற்கோள் காட்ட பாடக் குறிப்புகளைப் பதிவு செய்யுங்கள்.'
              : 'Index course handouts and syllabus text so AI Tutor Chat can cite exact passages and page numbers.'}
          </p>
        </div>
        {data?.provider && (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-soft border border-border px-3 py-1 text-xs font-semibold text-brand">
            <Sparkles className="w-3.5 h-3.5" />
            {isTa ? `ஆசிரியர் இயந்திரம்: ${data.provider}` : `Tutor engine: ${data.provider}`}
          </span>
        )}
      </div>

      {!isAuthenticated ? (
        <div className="rounded-[20px] bg-surface border border-border p-8 text-center text-sm text-ink-muted">
          {isTa
            ? 'வளாக அறிவுத் தளத்தில் பாட ஆவணங்களைப் பதிவேற்றவும் குறியிடவும் உள்நுழையவும்.'
            : 'Sign in to upload and index course documents into the campus knowledge base.'}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setFeedback(null);
              uploadMutation.mutate();
            }}
            className="rounded-[20px] bg-surface border border-border p-6 shadow-sm space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-base font-bold text-ink flex items-center gap-2">
                <FileUp className="w-4 h-4 text-brand" />
                {isTa ? 'புதிய வகுப்பு ஆவணத்தைக் குறியிடு' : 'Index New Lecture Document'}
              </h2>
              <button
                type="button"
                onClick={handleDownloadBlankTemplate}
                className="inline-flex items-center gap-1.5 rounded-full border border-border bg-bg px-3 py-1 text-xs font-semibold text-brand hover:bg-brand-soft"
              >
                <Download className="w-3.5 h-3.5" />
                {isTa ? 'வெற்று PDF' : 'Blank PDF'}
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-ink-muted mb-1">
                  {isTa ? 'பாடக் குறியீடு' : 'Course Code'}
                </label>
                <select
                  value={courseCode}
                  onChange={(e) => setCourseCode(e.target.value)}
                  className="w-full rounded-[12px] border border-border bg-bg px-3 py-2 text-sm text-ink"
                >
                  <option value="CS301">CS301 · Machine Learning</option>
                  <option value="CS304">CS304 · Database Systems</option>
                  <option value="CS308">CS308 · Operating Systems</option>
                  <option value="CS312">CS312 · Computer Networks</option>
                  <option value="MA301">MA301 · Probability & Stats</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-ink-muted mb-1">
                  {isTa ? 'கோப்புப் பெயர்' : 'File Name'}
                </label>
                <input
                  placeholder="Unit3_Trees.pdf"
                  value={filename}
                  onChange={(e) => setFilename(e.target.value)}
                  className="w-full rounded-[12px] border border-border bg-bg px-3 py-2 text-sm text-ink"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-ink-muted mb-1">
                {isTa ? 'விருப்பம்: .txt அல்லது .md கோப்பை ஏற்றவும்' : 'Optional: load a .txt or .md file'}
              </label>
              <input
                type="file"
                accept=".txt,.md,.pdf"
                onChange={handleFilePick}
                className="w-full rounded-[12px] border border-dashed border-border bg-bg p-2.5 text-xs text-ink-muted"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-ink-muted mb-1">
                {isTa
                  ? 'வகுப்பு / பாடத்திட்ட உள்ளடக்கம் (வெற்று வரிகள் பக்கங்களாகப் பிரிக்கப்படும்)'
                  : 'Lecture / Syllabus Content (blank lines split into cited pages)'}
              </label>
              <textarea
                required
                minLength={20}
                rows={7}
                placeholder={
                  isTa
                    ? 'அலகு விளக்கங்கள், வரையறைகள் அல்லது பாடத்திட்டத் தலைப்புகளை வெற்று வரிகளால் பிரித்து ஒட்டவும்...'
                    : 'Paste unit explanations, definitions, or syllabus topics separated by blank lines...'
                }
                value={contentText}
                onChange={(e) => setContentText(e.target.value)}
                className="w-full rounded-[12px] border border-border bg-bg p-3 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-brand/40"
              />
            </div>

            <button
              type="submit"
              disabled={uploadMutation.isPending}
              className="w-full rounded-full bg-brand text-white py-2.5 text-sm font-semibold hover:opacity-95 disabled:opacity-60"
            >
              {uploadMutation.isPending
                ? isTa
                  ? 'பகுதிகளைக் குறியிடுகிறது...'
                  : 'Indexing passages...'
                : isTa
                  ? 'AI ஆசிரியருக்கு ஆவணத்தைக் குறியிடு'
                  : 'Index Document for AI Tutor'}
            </button>

            {feedback && <p className="text-xs text-ink-muted text-center">{feedback}</p>}
          </form>

          <div className="rounded-[20px] bg-surface border border-border p-6 shadow-sm">
            <h2 className="font-display text-base font-bold text-ink mb-4 flex items-center gap-2">
              <FileText className="w-4 h-4 text-brand" />
              {isTa ? 'குறியிடப்பட்ட பாட ஆவணங்கள்' : 'Indexed Course Documents'}
            </h2>
            {isLoading ? (
              <div className="h-48 animate-pulse rounded-[14px] bg-bg" />
            ) : (data?.items ?? []).length === 0 ? (
              <div className="py-6 flex flex-col items-center text-center gap-3">
                <p className="text-sm text-ink-muted">
                  {isTa
                    ? 'இன்னும் ஆவணங்கள் குறியிடப்படவில்லை. இடதுபுறத்தில் உங்கள் முதல் அலகு குறிப்பைச் சேர்க்கவும்.'
                    : 'No documents indexed yet. Add your first unit note on the left.'}
                </p>
                <button
                  type="button"
                  onClick={handleDownloadBlankTemplate}
                  className="inline-flex items-center gap-1.5 rounded-full bg-brand text-white px-4 py-2 text-xs font-semibold hover:opacity-95"
                >
                  <Download className="w-3.5 h-3.5" />
                  {isTa ? 'வெற்று PDF பதிவிறக்கு' : 'Download Blank PDF'}
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                {(data?.items ?? []).map((doc) => (
                  <div key={doc.id} className="rounded-[14px] border border-border bg-bg/50 p-4 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-ink truncate">{doc.filename}</p>
                      <p className="text-xs text-ink-muted mt-0.5">
                        {doc.courseCode} · {doc.courseTitle} · {doc.pageCount}{' '}
                        {isTa ? 'பக்கம்' : `page${doc.pageCount === 1 ? '' : 's'}`}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="hidden sm:inline text-[11px] text-ink-muted">
                        {new Date(doc.createdAt).toLocaleDateString()}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleDownloadDocPdf(doc)}
                        disabled={downloadingId === doc.id}
                        className="inline-flex items-center gap-1 rounded-full bg-brand text-white px-3 py-1.5 text-xs font-semibold hover:opacity-95 disabled:opacity-60"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>{downloadingId === doc.id ? '...' : 'PDF'}</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
