import React, { useCallback, useState, useEffect } from 'react';
import { Users, Plus, Trash2, Heart, CheckCircle2, AlertCircle } from 'lucide-react';
import { FamilyMember } from '../../records/types/data-model';
import {
  fetchFamilyMembers,
  addFamilyMember,
  deleteFamilyMember,
} from '../services/familyService';

interface FamilyMemberManagerProps {
  hospitalId: string;
  patientId: string;
  selectedMemberId?: string;
  onSelectMember?: (member: FamilyMember) => void;
  showSelectorOnly?: boolean;
}

export const FamilyMemberManager: React.FC<FamilyMemberManagerProps> = ({
  hospitalId,
  patientId,
  selectedMemberId,
  onSelectMember,
  showSelectorOnly = false,
}) => {
  const [members, setMembers] = useState<FamilyMember[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isAdding, setIsAdding] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Form State
  const [name, setName] = useState('');
  const [relationship, setRelationship] = useState<'spouse' | 'child' | 'parent' | 'sibling' | 'other'>('spouse');
  const [dateOfBirth, setDateOfBirth] = useState('');
  const [gender, setGender] = useState<'male' | 'female' | 'other'>('female');
  const [phone, setPhone] = useState('');
  const [consentGranted, setConsentGranted] = useState(false);

  const loadMembers = useCallback(async () => {
    setIsLoading(true);
    try {
      const data = await fetchFamilyMembers(hospitalId, patientId);
      setMembers(data);
    } catch {
      setError('Unable to load family members');
    } finally {
      setIsLoading(false);
    }
  }, [hospitalId, patientId]);

  useEffect(() => {
    void loadMembers();
  }, [loadMembers]);

  const handleAddSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!name.trim()) {
      setError('Full name is required');
      return;
    }
    if (!dateOfBirth) {
      setError('Date of birth is required');
      return;
    }
    if (!consentGranted) {
      setError('Consent must be granted to register dependent per DPDP Act 2023');
      return;
    }

    try {
      const created = await addFamilyMember({
        hospitalId,
        primaryPatientId: patientId,
        name: name.trim(),
        relationship,
        dateOfBirth,
        gender,
        phone: phone.trim() || undefined,
        consentGranted: true,
      });

      setMembers((prev) => [...prev, created]);
      setIsAdding(false);
      setName('');
      setDateOfBirth('');
      setPhone('');
      setConsentGranted(false);
      if (onSelectMember) onSelectMember(created);
    } catch {
      setError('Failed to add family member');
    }
  };

  const handleDelete = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await deleteFamilyMember(hospitalId, id, patientId);
      setMembers((prev) => prev.filter((m) => m.id !== id));
    } catch {
      setError('Failed to remove family member');
    }
  };

  if (isLoading) {
    return (
      <div className="py-4 text-center text-xs text-slate-400 animate-pulse">
        Loading registered family dependents...
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {error && (
        <div className="p-3 text-xs bg-rose-50 text-rose-700 border border-rose-200 rounded-xl flex items-center space-x-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Member cards / selector */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        {members.map((member) => {
          const isSelected = selectedMemberId === member.id;
          return (
            <div
              key={member.id}
              role="button"
              tabIndex={0}
              aria-pressed={isSelected}
              onClick={() => onSelectMember && onSelectMember(member)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  if (onSelectMember) onSelectMember(member);
                }
              }}
              className={`p-3.5 rounded-2xl border text-left cursor-pointer transition-all flex items-center justify-between ${
                isSelected
                  ? 'border-teal-600 bg-teal-50/70 shadow-sm ring-2 ring-teal-500/20'
                  : 'border-slate-200 hover:border-slate-300 bg-white'
              }`}
            >
              <div className="flex items-center space-x-3">
                <div
                  className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                    isSelected ? 'bg-teal-600 text-white' : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  <Users className="w-4 h-4" />
                </div>
                <div>
                  <div className="flex items-center space-x-2">
                    <p className="text-xs font-bold text-slate-800">{member.name}</p>
                    <span className="text-[10px] font-semibold uppercase tracking-wider px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">
                      {member.relationship}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 capitalize">
                    {member.gender} • Born {member.dateOfBirth}
                  </p>
                </div>
              </div>

              {!showSelectorOnly && (
                <button
                  type="button"
                  aria-label={`Remove ${member.name}`}
                  onClick={(e) => handleDelete(member.id, e)}
                  className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          );
        })}
      </div>

      {/* Add Dependent Toggle / Form */}
      {!isAdding ? (
        <button
          type="button"
          onClick={() => setIsAdding(true)}
          className="w-full py-2.5 px-3 border border-dashed border-slate-300 hover:border-teal-500 hover:bg-teal-50/50 rounded-2xl text-xs font-bold text-slate-600 hover:text-teal-700 transition-colors flex items-center justify-center space-x-1.5"
        >
          <Plus className="w-4 h-4" />
          <span>Add New Family Member</span>
        </button>
      ) : (
        <form
          onSubmit={handleAddSubmit}
          className="p-4 bg-slate-50/80 border border-slate-200 rounded-2xl space-y-3"
        >
          <div className="flex items-center justify-between border-b border-slate-200 pb-2">
            <h4 className="text-xs font-bold text-slate-800 flex items-center space-x-1.5">
              <Heart className="w-3.5 h-3.5 text-rose-500" />
              <span>Register Family Dependent</span>
            </h4>
            <button
              type="button"
              onClick={() => setIsAdding(false)}
              className="text-xs text-slate-400 hover:text-slate-600"
            >
              Cancel
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                Full Name *
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Ramesh Sharma"
                className="w-full px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-500"
                required
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                Relationship *
              </label>
              <select
                value={relationship}
                onChange={(e) =>
                  setRelationship(e.target.value as 'spouse' | 'child' | 'parent' | 'sibling' | 'other')
                }
                className="w-full px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-500"
              >
                <option value="spouse">Spouse</option>
                <option value="child">Child / Dependent</option>
                <option value="parent">Parent</option>
                <option value="sibling">Sibling</option>
                <option value="other">Other</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                Date of Birth *
              </label>
              <input
                type="date"
                value={dateOfBirth}
                onChange={(e) => setDateOfBirth(e.target.value)}
                className="w-full px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-500"
                required
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                Gender *
              </label>
              <div className="flex items-center space-x-3 pt-1">
                {(['female', 'male', 'other'] as const).map((g) => (
                  <label key={g} className="flex items-center space-x-1 text-xs text-slate-600 capitalize">
                    <input
                      type="radio"
                      name="gender"
                      value={g}
                      checked={gender === g}
                      onChange={() => setGender(g)}
                      className="text-teal-600 focus:ring-teal-500"
                    />
                    <span>{g}</span>
                  </label>
                ))}
              </div>
            </div>
          </div>

          <div className="pt-1">
            <label className="flex items-start space-x-2 text-[11px] text-slate-600 cursor-pointer">
              <input
                type="checkbox"
                checked={consentGranted}
                onChange={(e) => setConsentGranted(e.target.checked)}
                className="mt-0.5 rounded text-teal-600 focus:ring-teal-500"
                required
              />
              <span>
                I confirm I have explicit consent to manage appointments and healthcare records for this dependent under DPDP Act 2023.
              </span>
            </label>
          </div>

          <div className="pt-2 flex justify-end space-x-2">
            <button
              type="button"
              onClick={() => setIsAdding(false)}
              className="px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-200 rounded-xl transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-1.5 text-xs font-bold text-white bg-teal-600 hover:bg-teal-700 rounded-xl shadow-sm transition-colors flex items-center space-x-1"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Save Dependent</span>
            </button>
          </div>
        </form>
      )}
    </div>
  );
};
