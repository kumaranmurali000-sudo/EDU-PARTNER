import React from 'react';
import { Download } from 'lucide-react';
import { downloadBlankTemplatePdf } from '../lib/pdfGenerator';
import { useApp } from '../context/AppContext';

interface EmptyPdfButtonProps {
  title: string;
  subtitle?: string;
  filename: string;
  fields?: string[];
  label?: string;
}

export const EmptyPdfButton: React.FC<EmptyPdfButtonProps> = ({
  title,
  subtitle,
  filename,
  fields,
  label,
}) => {
  const { language, showToast } = useApp();
  const isTa = language === 'ta';

  return (
    <button
      type="button"
      onClick={() => {
        downloadBlankTemplatePdf(title, subtitle, filename, fields);
        showToast(
          isTa
            ? `${title} வெற்று PDF பதிவிறக்கப்பட்டது.`
            : `Downloaded blank PDF: ${title}`,
        );
      }}
      className="inline-flex items-center gap-1.5 rounded-full border border-border bg-brand-soft px-4 py-1.5 text-xs font-semibold text-brand hover:opacity-90 transition-opacity"
    >
      <Download className="w-3.5 h-3.5 shrink-0" />
      <span>{label || (isTa ? 'வெற்று PDF பதிவிறக்கு' : 'Download Blank PDF')}</span>
    </button>
  );
};
