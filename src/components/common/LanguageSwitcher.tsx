import React from 'react';
import { useTranslation } from 'react-i18next';
import { Languages } from 'lucide-react';
import { SUPPORTED_LANGUAGES, SupportedLanguage } from '../../i18n';

interface LanguageSwitcherProps {
  className?: string;
}

export const LanguageSwitcher: React.FC<LanguageSwitcherProps> = ({ className }) => {
  const { i18n, t } = useTranslation();

  const handleChange = (event: React.ChangeEvent<HTMLSelectElement>) => {
    void i18n.changeLanguage(event.target.value as SupportedLanguage);
  };

  return (
    <label
      className={`inline-flex items-center space-x-1.5 text-xs text-slate-600 ${className ?? ''}`}
      title={t('common.language')}
    >
      <Languages className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
      <span className="sr-only">{t('common.language')}</span>
      <select
        value={i18n.language}
        onChange={handleChange}
        aria-label={t('common.language')}
        className="bg-transparent border border-slate-200 rounded-lg px-1.5 py-1 text-xs font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-teal-500 cursor-pointer"
      >
        {SUPPORTED_LANGUAGES.map((language) => (
          <option key={language.code} value={language.code}>
            {language.nativeLabel}
          </option>
        ))}
      </select>
    </label>
  );
};
