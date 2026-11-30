import React, { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { AlertCircle, ExternalLink, FileText, ShieldCheck } from 'lucide-react';
import { ShareLink, isShareLinkExpired, resolveShareLink } from '../services/documentService';

export const SharedDocumentPage: React.FC = () => {
  const { token } = useParams<{ token: string }>();
  const [link, setLink] = useState<ShareLink | null>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'invalid'>('loading');

  useEffect(() => {
    void (async () => {
      if (!token) {
        setState('invalid');
        return;
      }
      const resolved = await resolveShareLink(token);
      if (!resolved || isShareLinkExpired(resolved)) {
        setState('invalid');
        return;
      }
      setLink(resolved);
      setState('ready');
    })();
  }, [token]);

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
        <div className="flex items-center space-x-2">
          <ShieldCheck className="w-5 h-5 text-teal-600" />
          <h1 className="text-sm font-black text-slate-900">Shared medical document</h1>
        </div>

        {state === 'loading' && <p className="text-xs text-slate-400 animate-pulse">Verifying link...</p>}

        {state === 'invalid' && (
          <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-800 flex items-start space-x-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>This link is invalid or has expired. Ask the hospital to issue a new one.</span>
          </div>
        )}

        {state === 'ready' && link && (
          <>
            <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl flex items-start space-x-2">
              <FileText className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" />
              <div className="min-w-0">
                <p className="text-xs font-bold text-slate-800 break-words">{link.documentName}</p>
                <p className="text-[11px] text-slate-500">
                  Expires {new Date(link.expiresAt).toLocaleString()}
                </p>
              </div>
            </div>
            <a
              href={link.url}
              target="_blank"
              rel="noreferrer"
              className="w-full inline-flex items-center justify-center space-x-2 px-4 py-2.5 text-xs font-bold text-white bg-teal-600 hover:bg-teal-700 rounded-xl"
            >
              <ExternalLink className="w-4 h-4" />
              <span>Open document</span>
            </a>
            <p className="text-[10px] text-slate-400 leading-relaxed">
              This link grants access to a single document until it expires. Do not forward it to anyone
              you would not show the record to.
            </p>
          </>
        )}
      </div>
    </div>
  );
};
