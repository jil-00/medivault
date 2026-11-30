import React from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { FileQuestion, Home } from 'lucide-react';

export const NotFound: React.FC = () => {
  const { t } = useTranslation();

  return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] text-center px-4">
      <div className="w-16 h-16 bg-red-50 text-red-600 rounded-2xl flex items-center justify-center mb-4">
        <FileQuestion className="w-8 h-8" aria-hidden="true" />
      </div>
      <h2 className="text-2xl font-bold text-slate-800">{t('notFound.title')}</h2>
      <p className="text-slate-500 mt-2 max-w-md text-sm">{t('notFound.body')}</p>
      <Link
        to="/"
        className="mt-6 inline-flex items-center space-x-2 px-4 py-2 bg-teal-600 hover:bg-teal-700 text-white rounded-lg text-sm font-medium transition-colors shadow-sm"
      >
        <Home className="w-4 h-4" aria-hidden="true" />
        <span>{t('notFound.home')}</span>
      </Link>
    </div>
  );
};
