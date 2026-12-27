import { useEffect, useMemo, useRef, useState } from 'react';
import { Download, Plus, Printer, Trash2 } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { fetchFamilyMembers, fetchPatients, removeFamilyMember, saveFamilyMember } from '../lib/db';
import { getTranslations } from '../lib/i18n';
import type {
  FamilyMember,
  Patient,
  PedigreeBranch,
  PedigreeGeneration,
  PedigreeSex,
  PedigreeStatus,
} from '../types';

const GENERATIONS: PedigreeGeneration[] = ['I', 'II', 'III', 'IV'];

interface LayoutNode {
  member: FamilyMember;
  x: number;
  y: number;
}

export function PedigreeBuilderPage({ activePatient }: { activePatient: Patient | null }) {
  const { appUser, lang } = useAuth();
  const t = getTranslations(lang);
  const role = appUser?.role || 'patient';
  const isClinician = role === 'super_admin' || role === 'geneticist' || role === 'counselor';

  const [patients, setPatients] = useState<Patient[]>([]);
  const [patientId, setPatientId] = useState(activePatient?.id || '');
  const [members, setMembers] = useState<FamilyMember[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);

  // Form state for adding / editing node
  const [editingId, setEditingId] = useState<string | undefined>(undefined);
  const [name, setName] = useState('');
  const [relation, setRelation] = useState('Sibling');
  const [generation, setGeneration] = useState<PedigreeGeneration>('III');
  const [sex, setSex] = useState<PedigreeSex>('F');
  const [status, setStatus] = useState<PedigreeStatus>('unaffected');
  const [deceased, setDeceased] = useState(false);
  const [branch, setBranch] = useState<PedigreeBranch>('proband');
  const [consanguineous, setConsanguineous] = useState(false);
  const [isProband, setIsProband] = useState(false);
  const [condition, setCondition] = useState('');
  const [birthYear, setBirthYear] = useState('');
  const [verificationSource, setVerificationSource] = useState<'patient_reported' | 'clinically_verified'>(
    isClinician ? 'clinically_verified' : 'patient_reported'
  );
  const [notes, setNotes] = useState('');

  useEffect(() => {
    if (!appUser) return;
    fetchPatients(role, appUser.uid)
      .then((pts) => {
        setPatients(pts);
        if (!patientId && pts[0]) setPatientId(activePatient?.id || pts[0].id);
      })
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [appUser?.uid, role]);

  const loadMembers = async (pid: string) => {
    if (!appUser || !pid) return;
    setLoading(true);
    setError(null);
    try {
      const list = await fetchFamilyMembers(pid, role, appUser.uid);
      setMembers(list);
    } catch {
      setError('Could not load family pedigree records.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (patientId) void loadMembers(patientId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [patientId]);

  const currentPatient = patients.find((p) => p.id === patientId) || activePatient;

  const populateEditor = (m: FamilyMember) => {
    setSelectedId(m.id);
    setEditingId(m.id);
    setName(m.name);
    setRelation(m.relation);
    setGeneration(m.generation);
    setSex(m.sex);
    setStatus(m.status);
    setDeceased(m.deceased);
    setBranch(m.branch);
    setConsanguineous(m.consanguineous);
    setIsProband(m.isProband);
    setCondition(m.condition || '');
    setBirthYear(m.birthYear || '');
    setVerificationSource(isClinician ? m.verificationSource : 'patient_reported');
    setNotes(m.notes || '');
  };

  const resetEditor = () => {
    setSelectedId(null);
    setEditingId(undefined);
    setName('');
    setRelation('Relative');
    setGeneration('III');
    setSex('M');
    setStatus('unaffected');
    setDeceased(false);
    setBranch('proband');
    setConsanguineous(false);
    setIsProband(false);
    setCondition('');
    setBirthYear('');
    setVerificationSource(isClinician ? 'clinically_verified' : 'patient_reported');
    setNotes('');
  };

  const handleSaveMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!appUser || !patientId || !name.trim()) return;
    setSaving(true);
    setError(null);
    try {
      await saveFamilyMember(
        {
          patientId,
          ...(currentPatient?.ownerUserId ? { patientUserId: currentPatient.ownerUserId } : {}),
          name: name.trim(),
          relation: relation.trim(),
          generation,
          sex,
          status,
          deceased,
          branch,
          consanguineous,
          isProband,
          verificationSource: isClinician ? verificationSource : 'patient_reported',
          ...(condition.trim() ? { condition: condition.trim() } : {}),
          ...(birthYear.trim() ? { birthYear: birthYear.trim() } : {}),
          ...(notes.trim() ? { notes: notes.trim() } : {}),
          createdBy: appUser.uid,
        },
        editingId
      );
      resetEditor();
      await loadMembers(patientId);
    } catch {
      setError('Unable to save family member. Check your permissions.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await removeFamilyMember(id);
      if (editingId === id) resetEditor();
      if (patientId) await loadMembers(patientId);
    } catch {
      setError('Unable to delete member.');
    }
  };

  const exportSvg = () => {
    if (!svgRef.current) return;
    const xml = new XMLSerializer().serializeToString(svgRef.current);
    const blob = new Blob([xml], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `gencare-pedigree-${currentPatient?.mrn || 'record'}.svg`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // Layout nodes across Generations I – IV
  const { nodes, rowCounts } = useMemo(() => {
    const byGen: Record<PedigreeGeneration, FamilyMember[]> = { I: [], II: [], III: [], IV: [] };
    for (const m of members) byGen[m.generation].push(m);
    const width = 900;
    const genY: Record<PedigreeGeneration, number> = { I: 85, II: 225, III: 365, IV: 500 };
    const laid: LayoutNode[] = [];
    const counts: Record<PedigreeGeneration, number> = { I: 0, II: 0, III: 0, IV: 0 };

    for (const g of GENERATIONS) {
      const row = byGen[g];
      counts[g] = row.length;
      const gap = Math.min(180, (width - 160) / Math.max(1, row.length));
      const startX = width / 2 - ((row.length - 1) * gap) / 2;
      row.forEach((member, idx) => {
        laid.push({ member, x: startX + idx * gap, y: genY[g] });
      });
    }
    return { nodes: laid, rowCounts: counts };
  }, [members]);

  // Partner / parent-child connectors
  const connectors = useMemo(() => {
    const lines: Array<{ x1: number; y1: number; x2: number; y2: number; double?: boolean; dashed?: boolean }> = [];
    for (const g of ['I', 'II', 'III'] as PedigreeGeneration[]) {
      const row = nodes.filter((n) => n.member.generation === g);
      const male = row.find((n) => n.member.sex === 'M');
      const female = row.find((n) => n.member.sex === 'F');
      if (male && female) {
        const isConsang = male.member.consanguineous || female.member.consanguineous;
        lines.push({ x1: male.x, y1: male.y, x2: female.x, y2: female.y, double: isConsang });
        const midX = (male.x + female.x) / 2;
        const nextGen = g === 'I' ? 'II' : g === 'II' ? 'III' : 'IV';
        const children = nodes.filter((n) => n.member.generation === nextGen);
        if (children.length > 0) {
          const dropY = male.y + 62;
          lines.push({ x1: midX, y1: male.y, x2: midX, y2: dropY });
          const minX = Math.min(...children.map((c) => c.x));
          const maxX = Math.max(...children.map((c) => c.x));
          lines.push({ x1: minX, y1: dropY, x2: maxX, y2: dropY });
          for (const ch of children) {
            lines.push({ x1: ch.x, y1: dropY, x2: ch.x, y2: ch.y - 26 });
          }
        }
      }
    }
    return lines;
  }, [nodes]);

  return (
    <div className="space-y-5">
      {/* Top toolbar */}
      <div className="bg-white border border-[#DCE4EC] rounded-xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-4 no-print">
        <div className="flex flex-wrap items-center gap-3">
          <label className="text-xs font-medium text-[#5B6B7C]">{t.common.patient}</label>
          <select
            value={patientId}
            onChange={(e) => {
              setPatientId(e.target.value);
              resetEditor();
            }}
            className="px-3 py-2 text-sm border border-[#DCE4EC] rounded-lg bg-white min-w-[220px]"
          >
            {patients.map((p) => (
              <option key={p.id} value={p.id}>{p.fullName} ({p.mrn})</option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={resetEditor}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#102A43] border border-[#DCE4EC] rounded-lg hover:bg-[#EAF5F4] cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            {lang === 'ur' ? 'نیا رشتہ دار' : 'New relative'}
          </button>
          <button
            type="button"
            onClick={exportSvg}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#102A43] border border-[#DCE4EC] rounded-lg hover:bg-[#EAF5F4] cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            {t.common.exportSvg}
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-white bg-[#102A43] rounded-lg hover:bg-[#1E3F5E] cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            {t.common.print}
          </button>
        </div>
      </div>

      {error && (
        <div className="p-3 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-sm text-[#DC2626]">{error}</div>
      )}

      <div className="grid lg:grid-cols-12 gap-6 items-start">
        {/* Pedigree SVG Canvas */}
        <div className="lg:col-span-8 bg-white border border-[#DCE4EC] rounded-xl overflow-hidden">
          <div className="px-5 py-3 border-b border-[#DCE4EC] flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-[#102A43]">
                {currentPatient ? `${currentPatient.fullName} · ${currentPatient.mrn}` : 'Family Pedigree'}
              </h3>
              <p className="text-xs text-[#5B6B7C]">
                {lang === 'ur'
                  ? 'کسی بھی رکن پر کلک کر کے ترمیم کریں'
                  : 'Click any symbol to inspect or update clinical status'}
              </p>
            </div>
            <div className="text-[11px] text-[#5B6B7C] flex flex-wrap items-center gap-3">
              <span>□ Male</span>
              <span>○ Female</span>
              <span>■ Affected</span>
              <span>⊙ Carrier</span>
              <span>═ Consanguinity</span>
              <span>/ Deceased</span>
            </div>
          </div>

          <div className="overflow-x-auto bg-[#FAFCFD] p-3">
            {loading ? (
              <div className="h-[460px] flex items-center justify-center text-sm text-[#5B6B7C]">{t.common.loading}</div>
            ) : (
              <svg
                ref={svgRef}
                viewBox="0 0 900 580"
                className="w-full min-w-[680px] h-auto select-none"
                xmlns="http://www.w3.org/2000/svg"
              >
                <rect x="0" y="0" width="900" height="580" fill="#FAFCFD" />

                {/* Generation row markers */}
                {GENERATIONS.map((gen, idx) => {
                  const y = [85, 225, 365, 500][idx];
                  if (rowCounts[gen] === 0 && idx === 3) return null;
                  return (
                    <g key={gen}>
                      <line x1="20" y1={y + 62} x2="880" y2={y + 62} stroke="#E6EDF3" strokeWidth="1" strokeDasharray="3 5" />
                      <text x="32" y={y + 5} fill="#5B6B7C" fontSize="13" fontWeight="600" fontFamily="IBM Plex Mono, monospace">
                        {gen}
                      </text>
                    </g>
                  );
                })}

                {/* Relationship lines */}
                {connectors.map((ln, idx) => (
                  <g key={idx}>
                    <line
                      x1={ln.x1}
                      y1={ln.y1}
                      x2={ln.x2}
                      y2={ln.y2}
                      stroke="#102A43"
                      strokeWidth="1.75"
                    />
                    {ln.double && (
                      <line
                        x1={ln.x1}
                        y1={ln.y1 + 5}
                        x2={ln.x2}
                        y2={ln.y2 + 5}
                        stroke="#167D89"
                        strokeWidth="1.75"
                      />
                    )}
                  </g>
                ))}

                {/* Family Member Symbols */}
                {nodes.map(({ member: m, x, y }) => {
                  const isSelected = selectedId === m.id;
                  const fill = m.status === 'affected' ? '#102A43' : '#FFFFFF';
                  const stroke = isSelected ? '#167D89' : '#102A43';
                  const strokeW = isSelected ? 3 : 2;
                  const dash = m.verificationSource === 'patient_reported' ? '4 2' : undefined;

                  return (
                    <g
                      key={m.id}
                      transform={`translate(${x}, ${y})`}
                      onClick={() => populateEditor(m)}
                      className="cursor-pointer"
                    >
                      {m.sex === 'M' && (
                        <rect
                          x="-22"
                          y="-22"
                          width="44"
                          height="44"
                          fill={fill}
                          stroke={stroke}
                          strokeWidth={strokeW}
                          strokeDasharray={dash}
                        />
                      )}
                      {m.sex === 'F' && (
                        <circle
                          cx="0"
                          cy="0"
                          r="22"
                          fill={fill}
                          stroke={stroke}
                          strokeWidth={strokeW}
                          strokeDasharray={dash}
                        />
                      )}
                      {m.sex === 'U' && (
                        <polygon
                          points="0,-25 25,0 0,25 -25,0"
                          fill={fill}
                          stroke={stroke}
                          strokeWidth={strokeW}
                          strokeDasharray={dash}
                        />
                      )}

                      {/* Carrier dot */}
                      {m.status === 'carrier' && <circle cx="0" cy="0" r="6" fill="#167D89" />}

                      {/* Unknown status mark */}
                      {m.status === 'unknown' && (
                        <text x="0" y="5" textAnchor="middle" fill="#5B6B7C" fontSize="15" fontWeight="600">
                          ?
                        </text>
                      )}

                      {/* Deceased slash */}
                      {m.deceased && (
                        <line x1="-26" y1="26" x2="26" y2="-26" stroke="#DC2626" strokeWidth="2.2" />
                      )}

                      {/* Proband arrow */}
                      {m.isProband && (
                        <g>
                          <line x1="-44" y1="36" x2="-24" y2="18" stroke="#167D89" strokeWidth="2.2" />
                          <polygon points="-22,16 -30,17 -26,23" fill="#167D89" />
                          <text x="-52" y="42" fill="#167D89" fontSize="11" fontWeight="700">
                            P
                          </text>
                        </g>
                      )}

                      {/* Text labels */}
                      <text x="0" y="38" textAnchor="middle" fill="#102A43" fontSize="12" fontWeight="600">
                        {m.name}
                      </text>
                      <text x="0" y="52" textAnchor="middle" fill="#5B6B7C" fontSize="10.5">
                        {m.relation}
                      </text>
                      {m.condition && (
                        <text x="0" y="65" textAnchor="middle" fill="#167D89" fontSize="9.5">
                          {m.condition.slice(0, 26)}
                        </text>
                      )}
                    </g>
                  );
                })}

                {nodes.length === 0 && (
                  <text x="450" y="290" textAnchor="middle" fill="#5B6B7C" fontSize="14">
                    Add family members on the right to build the pedigree diagram.
                  </text>
                )}
              </svg>
            )}
          </div>

          <div className="px-5 py-3 border-t border-[#DCE4EC] text-xs text-[#5B6B7C] flex flex-wrap items-center justify-between gap-2">
            <span>Dashed border = {t.common.patientReported} · Solid border = {t.common.verified}</span>
            <span>{members.length} relatives documented</span>
          </div>
        </div>

        {/* Member Editor Form */}
        <form onSubmit={handleSaveMember} className="lg:col-span-4 bg-white border border-[#DCE4EC] rounded-xl p-5 space-y-3.5 no-print">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-semibold text-[#102A43]">
              {editingId ? (lang === 'ur' ? 'رکن میں ترمیم' : 'Edit family member') : (lang === 'ur' ? 'نیا رکن شامل کریں' : 'Add family member')}
            </h3>
            {editingId && (
              <button
                type="button"
                onClick={() => void handleDelete(editingId)}
                className="inline-flex items-center gap-1 text-xs text-[#DC2626] hover:underline cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                {t.common.delete}
              </button>
            )}
          </div>

          <div>
            <label className="block text-xs font-medium text-[#5B6B7C] mb-1">Full name *</label>
            <input required value={name} onChange={(e) => setName(e.target.value)} className="w-full px-3 py-2 text-sm border border-[#DCE4EC] rounded-lg" />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#5B6B7C] mb-1">Relation *</label>
              <input required value={relation} onChange={(e) => setRelation(e.target.value)} placeholder="e.g. Father" className="w-full px-3 py-2 text-sm border border-[#DCE4EC] rounded-lg" />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#5B6B7C] mb-1">Generation</label>
              <select value={generation} onChange={(e) => setGeneration(e.target.value as PedigreeGeneration)} className="w-full px-3 py-2 text-sm border border-[#DCE4EC] rounded-lg">
                {GENERATIONS.map((g) => (
                  <option key={g} value={g}>Gen {g}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#5B6B7C] mb-1">Sex</label>
              <select value={sex} onChange={(e) => setSex(e.target.value as PedigreeSex)} className="w-full px-3 py-2 text-sm border border-[#DCE4EC] rounded-lg">
                <option value="M">Male (Square)</option>
                <option value="F">Female (Circle)</option>
                <option value="U">Unknown (Diamond)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#5B6B7C] mb-1">Clinical status</label>
              <select value={status} onChange={(e) => setStatus(e.target.value as PedigreeStatus)} className="w-full px-3 py-2 text-sm border border-[#DCE4EC] rounded-lg">
                <option value="unaffected">Unaffected</option>
                <option value="affected">Affected</option>
                <option value="carrier">Carrier</option>
                <option value="unknown">Unknown</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#5B6B7C] mb-1">Branch</label>
              <select value={branch} onChange={(e) => setBranch(e.target.value as PedigreeBranch)} className="w-full px-3 py-2 text-sm border border-[#DCE4EC] rounded-lg">
                <option value="paternal">Paternal</option>
                <option value="maternal">Maternal</option>
                <option value="proband">Proband</option>
                <option value="spouse">Spouse</option>
                <option value="descendant">Descendant</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#5B6B7C] mb-1">Birth year</label>
              <input value={birthYear} onChange={(e) => setBirthYear(e.target.value)} placeholder="1972" className="w-full px-3 py-2 text-sm border border-[#DCE4EC] rounded-lg font-mono" />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#5B6B7C] mb-1">Reported / verified condition</label>
            <input value={condition} onChange={(e) => setCondition(e.target.value)} placeholder="e.g. Beta-thalassemia trait" className="w-full px-3 py-2 text-sm border border-[#DCE4EC] rounded-lg" />
          </div>

          {isClinician && (
            <div>
              <label className="block text-xs font-medium text-[#5B6B7C] mb-1">Verification source</label>
              <select value={verificationSource} onChange={(e) => setVerificationSource(e.target.value as 'patient_reported' | 'clinically_verified')} className="w-full px-3 py-2 text-sm border border-[#DCE4EC] rounded-lg">
                <option value="patient_reported">{t.common.patientReported}</option>
                <option value="clinically_verified">{t.common.verified}</option>
              </select>
            </div>
          )}

          <div className="space-y-2 pt-1 text-xs text-[#243447]">
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={deceased} onChange={(e) => setDeceased(e.target.checked)} />
              Deceased (diagonal slash)
            </label>
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={isProband} onChange={(e) => setIsProband(e.target.checked)} />
              Mark as Proband (index patient arrow)
            </label>
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={consanguineous} onChange={(e) => setConsanguineous(e.target.checked)} />
              Consanguineous union (double connector line)
            </label>
          </div>

          <textarea
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Additional notes..."
            className="w-full px-3 py-2 text-sm border border-[#DCE4EC] rounded-lg resize-none"
          />

          <button
            type="submit"
            disabled={saving || !patientId}
            className="w-full px-4 py-2.5 text-sm font-medium text-white bg-[#167D89] rounded-lg hover:bg-[#11626C] transition-colors disabled:opacity-50 cursor-pointer"
          >
            {saving ? t.common.loading : editingId ? t.common.save : t.common.add}
          </button>
        </form>
      </div>
    </div>
  );
}
