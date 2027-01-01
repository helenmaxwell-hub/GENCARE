import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Copy,
  ExternalLink,
  FileSpreadsheet,
  FolderOpen,
  Plus,
  RefreshCw,
  Search,
  Send,
  X,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import {
  appendRowsToSheet,
  clearWorkspaceAccessToken,
  connectGoogleWorkspace,
  createSpreadsheetWithHeaders,
  getSpreadsheetMetadata,
  getWorkspaceAccessToken,
  initWorkspaceAuthListener,
  listDriveSpreadsheets,
  readSheetValues,
  type DriveSpreadsheetItem,
  type SpreadsheetMetadata,
} from '../lib/googleSheets';
import {
  CLASSIFICATION_LABELS,
  EXISTING_PLATFORM_ARCHITECTURE,
  LEAD_SHEET_HEADERS,
  leadToRow,
  PRODUCT_ROADMAP_ITEMS,
  ROADMAP_SHEET_HEADERS,
  roadmapToRow,
  VERIFIED_PUBLIC_LEADS,
  type RecommendationClassification,
  type ResearchedLead,
} from '../data/verifiedLeadsData';

interface PendingConfirm {
  title: string;
  description: string;
  confirmLabel: string;
  run: () => Promise<void>;
}

const LEAD_SPREADSHEET_TITLE = 'Healthcare Platform — Lead Database (RWP & ISB)';
const ROADMAP_SPREADSHEET_TITLE = 'Healthcare Platform — Product Roadmap & Feature Suggestions';

function GoogleSignInButton({
  onClick,
  busy,
  label,
}: {
  onClick: () => void;
  busy: boolean;
  label: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={busy}
      className="inline-flex items-center justify-center gap-3 px-5 py-2.5 bg-white border border-[#747775] rounded-md text-sm font-medium text-[#1F1F1F] hover:bg-[#F8FAFC] transition-colors cursor-pointer disabled:opacity-60 shadow-sm"
    >
      <svg className="w-5 h-5 shrink-0" viewBox="0 0 48 48" aria-hidden="true">
        <path
          fill="#EA4335"
          d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
        />
        <path
          fill="#4285F4"
          d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
        />
        <path
          fill="#FBBC05"
          d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
        />
        <path
          fill="#34A853"
          d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
        />
      </svg>
      <span>{busy ? 'Connecting...' : label}</span>
    </button>
  );
}

export function LeadResearchPage() {
  const { lang } = useAuth();
  const [wsToken, setWsToken] = useState<string | null>(() => getWorkspaceAccessToken());
  const [wsEmail, setWsEmail] = useState<string>('');
  const [connecting, setConnecting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [driveFiles, setDriveFiles] = useState<DriveSpreadsheetItem[]>([]);
  const [loadingDrive, setLoadingDrive] = useState(false);

  const [activeLeadSheet, setActiveLeadSheet] = useState<SpreadsheetMetadata | null>(null);
  const [activeLeadTab, setActiveLeadTab] = useState<string>('');
  const [leadSheetRows, setLeadSheetRows] = useState<string[][]>([]);

  const [activeRoadmapSheet, setActiveRoadmapSheet] = useState<SpreadsheetMetadata | null>(null);
  const [activeRoadmapTab, setActiveRoadmapTab] = useState<string>('');
  const [roadmapSheetRows, setRoadmapSheetRows] = useState<string[][]>([]);

  const [inspectingId, setInspectingId] = useState<string | null>(null);
  const [cityFilter, setCityFilter] = useState<'all' | 'Islamabad' | 'Rawalpindi'>('all');
  const [priorityFilter, setPriorityFilter] = useState<'all' | 'High' | 'Medium' | 'Low'>('all');
  const [classificationFilter, setClassificationFilter] = useState<'all' | RecommendationClassification>('all');
  const [selectedLeadIds, setSelectedLeadIds] = useState<Set<string>>(
    () => new Set(VERIFIED_PUBLIC_LEADS.filter((l) => l.leadPriority !== 'Low').map((l) => l.leadId))
  );
  const [activeLeadDetail, setActiveLeadDetail] = useState<ResearchedLead | null>(null);
  const [copiedDraft, setCopiedDraft] = useState(false);

  const [pendingConfirm, setPendingConfirm] = useState<PendingConfirm | null>(null);
  const [mutating, setMutating] = useState(false);

  const refreshDrive = useCallback(async (tokenToUse: string) => {
    setLoadingDrive(true);
    setError(null);
    try {
      const files = await listDriveSpreadsheets(tokenToUse);
      setDriveFiles(files);
    } catch (err) {
      if (err instanceof Error && err.message === 'AUTH_EXPIRED') {
        setWsToken(null);
        setError('Your Google Drive session expired. Please reconnect with Google.');
      } else {
        setError(err instanceof Error ? err.message : 'Unable to list spreadsheets from Google Drive.');
      }
    } finally {
      setLoadingDrive(false);
    }
  }, []);

  useEffect(() => {
    const unsub = initWorkspaceAuthListener(() => {
      setWsToken(null);
      setDriveFiles([]);
      setActiveLeadSheet(null);
      setActiveRoadmapSheet(null);
    });
    return unsub;
  }, []);

  useEffect(() => {
    if (wsToken) {
      void refreshDrive(wsToken);
    }
  }, [wsToken, refreshDrive]);

  const handleConnect = async () => {
    setConnecting(true);
    setError(null);
    try {
      const { user, accessToken } = await connectGoogleWorkspace();
      setWsToken(accessToken);
      setWsEmail(user.email || '');
      setNotice('Connected to Google Drive and Google Sheets.');
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Google sign-in was cancelled or blocked. Please allow pop-ups and try again.'
      );
    } finally {
      setConnecting(false);
    }
  };

  const handleDisconnect = () => {
    clearWorkspaceAccessToken();
    setWsToken(null);
    setWsEmail('');
    setDriveFiles([]);
    setActiveLeadSheet(null);
    setActiveRoadmapSheet(null);
    setLeadSheetRows([]);
    setRoadmapSheetRows([]);
    setNotice('Disconnected from Google Drive and Google Sheets.');
  };

  const handleInspectAs = async (fileId: string, role: 'lead' | 'roadmap') => {
    if (!wsToken) return;
    setInspectingId(fileId);
    setError(null);
    setNotice(null);
    try {
      const meta = await getSpreadsheetMetadata(wsToken, fileId);
      const firstTab = meta.sheets[0]?.title || '';
      const values = firstTab ? await readSheetValues(wsToken, fileId, firstTab) : [];
      if (role === 'lead') {
        setActiveLeadSheet(meta);
        setActiveLeadTab(firstTab);
        setLeadSheetRows(values);
        setNotice(`Loaded Lead Database "${meta.title}" (${firstTab}: ${Math.max(0, values.length - 1)} existing data rows).`);
      } else {
        setActiveRoadmapSheet(meta);
        setActiveRoadmapTab(firstTab);
        setRoadmapSheetRows(values);
        setNotice(`Loaded Roadmap "${meta.title}" (${firstTab}: ${Math.max(0, values.length - 1)} existing data rows).`);
      }
    } catch (err) {
      if (err instanceof Error && err.message === 'AUTH_EXPIRED') {
        setWsToken(null);
        setError('Your Google session expired. Please reconnect.');
      } else {
        setError(err instanceof Error ? err.message : 'Unable to inspect spreadsheet.');
      }
    } finally {
      setInspectingId(null);
    }
  };

  const handleSwitchTab = async (role: 'lead' | 'roadmap', nextTab: string) => {
    if (!wsToken) return;
    const meta = role === 'lead' ? activeLeadSheet : activeRoadmapSheet;
    if (!meta) return;
    setError(null);
    try {
      const values = await readSheetValues(wsToken, meta.spreadsheetId, nextTab);
      if (role === 'lead') {
        setActiveLeadTab(nextTab);
        setLeadSheetRows(values);
      } else {
        setActiveRoadmapTab(nextTab);
        setRoadmapSheetRows(values);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to read selected tab.');
    }
  };

  // Duplicate detection comparing Business Name, Phone, Email, and Website against existing live sheet rows
  const duplicateLeadIds = useMemo(() => {
    const dupes = new Set<string>();
    if (leadSheetRows.length <= 1) return dupes;
    const bodyText = leadSheetRows
      .slice(1)
      .map((r) => r.join(' | ').toLowerCase());
    for (const lead of VERIFIED_PUBLIC_LEADS) {
      const normName = lead.businessName.toLowerCase();
      const normPhone = lead.phone.replace(/\D/g, '').slice(-8);
      const normEmail = lead.email.toLowerCase();
      const normWeb = lead.website.toLowerCase().replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '');
      const matched = bodyText.some((rowStr) => {
        const digits = rowStr.replace(/\D/g, '');
        return (
          (normName && rowStr.includes(normName)) ||
          (normEmail && rowStr.includes(normEmail)) ||
          (normWeb && rowStr.includes(normWeb)) ||
          (normPhone.length >= 7 && digits.includes(normPhone))
        );
      });
      if (matched) dupes.add(lead.leadId);
    }
    return dupes;
  }, [leadSheetRows]);

  const duplicateFeatureIds = useMemo(() => {
    const dupes = new Set<string>();
    if (roadmapSheetRows.length <= 1) return dupes;
    const existingIds = new Set(roadmapSheetRows.slice(1).map((r) => (r[0] || '').trim().toLowerCase()));
    const existingNames = new Set(roadmapSheetRows.slice(1).map((r) => (r[1] || '').trim().toLowerCase()));
    for (const item of PRODUCT_ROADMAP_ITEMS) {
      if (
        existingIds.has(item.featureId.toLowerCase()) ||
        existingNames.has(item.featureName.toLowerCase())
      ) {
        dupes.add(item.featureId);
      }
    }
    return dupes;
  }, [roadmapSheetRows]);

  const filteredLeads = useMemo(() => {
    return VERIFIED_PUBLIC_LEADS.filter((l) => {
      if (cityFilter !== 'all' && l.city !== cityFilter) return false;
      if (priorityFilter !== 'all' && l.leadPriority !== priorityFilter) return false;
      return true;
    });
  }, [cityFilter, priorityFilter]);

  const filteredRoadmapItems = useMemo(() => {
    if (classificationFilter === 'all') return PRODUCT_ROADMAP_ITEMS;
    return PRODUCT_ROADMAP_ITEMS.filter((item) => item.status === classificationFilter);
  }, [classificationFilter]);

  const toggleLeadSelection = (id: string) => {
    setSelectedLeadIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const requestCreateLeadSheet = () => {
    if (!wsToken) return;
    setPendingConfirm({
      title: 'Create Lead Database Google Sheet?',
      description: `This will create a new spreadsheet titled "${LEAD_SPREADSHEET_TITLE}" with a "Leads" tab and all 39 required columns. Check your existing Drive list above first to avoid duplicates.`,
      confirmLabel: 'Create Lead Sheet',
      run: async () => {
        const meta = await createSpreadsheetWithHeaders(
          wsToken,
          LEAD_SPREADSHEET_TITLE,
          'Leads',
          LEAD_SHEET_HEADERS
        );
        setActiveLeadSheet(meta);
        setActiveLeadTab('Leads');
        setLeadSheetRows([LEAD_SHEET_HEADERS]);
        await refreshDrive(wsToken);
        setNotice(`Created "${meta.title}" with 39 columns.`);
      },
    });
  };

  const requestCreateRoadmapSheet = () => {
    if (!wsToken) return;
    setPendingConfirm({
      title: 'Create Product Roadmap Google Sheet?',
      description: `This will create a new spreadsheet titled "${ROADMAP_SPREADSHEET_TITLE}" with a "Roadmap" tab and all 17 required columns.`,
      confirmLabel: 'Create Roadmap Sheet',
      run: async () => {
        const meta = await createSpreadsheetWithHeaders(
          wsToken,
          ROADMAP_SPREADSHEET_TITLE,
          'Roadmap',
          ROADMAP_SHEET_HEADERS
        );
        setActiveRoadmapSheet(meta);
        setActiveRoadmapTab('Roadmap');
        setRoadmapSheetRows([ROADMAP_SHEET_HEADERS]);
        await refreshDrive(wsToken);
        setNotice(`Created "${meta.title}" with 17 columns.`);
      },
    });
  };

  const requestAppendLeads = () => {
    if (!wsToken || !activeLeadSheet || !activeLeadTab) return;
    const toWrite = VERIFIED_PUBLIC_LEADS.filter(
      (l) => selectedLeadIds.has(l.leadId) && !duplicateLeadIds.has(l.leadId)
    );
    if (toWrite.length === 0) {
      setError('Select at least one non-duplicate lead to append.');
      return;
    }
    setPendingConfirm({
      title: `Append ${toWrite.length} lead(s) to Google Sheet?`,
      description: `This will add ${toWrite.length} verified Rawalpindi/Islamabad healthcare lead row(s) to "${activeLeadSheet.title}" (tab: "${activeLeadTab}"). Duplicate matches already present in the sheet are excluded automatically.`,
      confirmLabel: `Append ${toWrite.length} Lead(s)`,
      run: async () => {
        const rows = toWrite.map(leadToRow);
        const added = await appendRowsToSheet(
          wsToken,
          activeLeadSheet.spreadsheetId,
          activeLeadTab,
          rows
        );
        const refreshed = await readSheetValues(wsToken, activeLeadSheet.spreadsheetId, activeLeadTab);
        setLeadSheetRows(refreshed);
        setNotice(`Appended ${added} verified lead row(s) to "${activeLeadSheet.title}".`);
      },
    });
  };

  const requestAppendRoadmap = () => {
    if (!wsToken || !activeRoadmapSheet || !activeRoadmapTab) return;
    const toWrite = PRODUCT_ROADMAP_ITEMS.filter((i) => !duplicateFeatureIds.has(i.featureId));
    if (toWrite.length === 0) {
      setNotice('All roadmap items already exist in the selected sheet.');
      return;
    }
    setPendingConfirm({
      title: `Append ${toWrite.length} roadmap item(s)?`,
      description: `This will add ${toWrite.length} product feature row(s) to "${activeRoadmapSheet.title}" (tab: "${activeRoadmapTab}"). Existing feature IDs/names are skipped.`,
      confirmLabel: `Append ${toWrite.length} Item(s)`,
      run: async () => {
        const rows = toWrite.map(roadmapToRow);
        const added = await appendRowsToSheet(
          wsToken,
          activeRoadmapSheet.spreadsheetId,
          activeRoadmapTab,
          rows
        );
        const refreshed = await readSheetValues(
          wsToken,
          activeRoadmapSheet.spreadsheetId,
          activeRoadmapTab
        );
        setRoadmapSheetRows(refreshed);
        setNotice(`Appended ${added} roadmap row(s) to "${activeRoadmapSheet.title}".`);
      },
    });
  };

  const runConfirmedAction = async () => {
    if (!pendingConfirm) return;
    setMutating(true);
    setError(null);
    try {
      await pendingConfirm.run();
      setPendingConfirm(null);
    } catch (err) {
      if (err instanceof Error && err.message === 'AUTH_EXPIRED') {
        setWsToken(null);
        setError('Your Google session expired. Please reconnect.');
      } else {
        setError(err instanceof Error ? err.message : 'Operation failed.');
      }
      setPendingConfirm(null);
    } finally {
      setMutating(false);
    }
  };

  // Signed-out / disconnected view — never render fake Drive files before connecting
  if (!wsToken) {
    return (
      <div className="space-y-6">
        <div>
          <p className="text-xs font-medium text-[#167D89] mb-1">
            {lang === 'ur' ? 'سپر ایڈمن ریسرچ ورک اسپیس' : 'Super Admin Research Workspace'}
          </p>
          <h2 className="text-2xl font-bold text-[#102A43]">
            {lang === 'ur'
              ? 'ہیلتھ کیئر لیڈ ریسرچ اور گوگل شیٹس'
              : 'Healthcare Lead Research & Google Sheets'}
          </h2>
          <p className="text-sm text-[#5B6B7C] mt-1 max-w-2xl">
            {lang === 'ur'
              ? 'راولپنڈی اور اسلام آباد کے کلینکس و اسپتالوں کی تصدیق شدہ فہرست، ڈپلیکیٹ چیک، اور پروڈکٹ روڈ میپ کو اپنے گوگل شیٹس کے ساتھ جوڑیں۔'
              : 'Connect Google Drive and Google Sheets to check for existing lead spreadsheets, prevent duplicates, inspect column headers, and save verified Rawalpindi & Islamabad leads with your explicit confirmation.'}
          </p>
        </div>

        {error && (
          <div className="p-4 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-sm text-[#DC2626] flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}
        {notice && (
          <div className="p-4 rounded-xl bg-[#EAF5F4] border border-[#BBDCD8] text-sm text-[#102A43] flex items-start gap-2.5">
            <CheckCircle2 className="w-4 h-4 text-[#159B78] shrink-0 mt-0.5" />
            <span>{notice}</span>
          </div>
        )}

        <div className="bg-white border border-[#DCE4EC] rounded-2xl p-8 max-w-2xl space-y-5">
          <div className="flex items-start gap-3">
            <FileSpreadsheet className="w-6 h-6 text-[#167D89] shrink-0 mt-0.5" />
            <div className="space-y-1">
              <h3 className="text-lg font-semibold text-[#102A43]">
                Connect Google Drive & Google Sheets
              </h3>
              <p className="text-sm text-[#5B6B7C] leading-relaxed">
                Connecting allows this workspace to list existing spreadsheets in your Drive (read-only), read tab names and rows to detect duplicates, and create or append rows to your Lead Database and Product Roadmap sheets only after you confirm each action.
              </p>
            </div>
          </div>

          <div className="pt-2">
            <GoogleSignInButton
              onClick={() => void handleConnect()}
              busy={connecting}
              label="Sign in with Google"
            />
          </div>

          <p className="text-xs text-[#5B6B7C] pt-2 border-t border-[#DCE4EC]">
            Your Google access token is kept in memory only and cleared when you sign out. No outreach emails or messages are ever sent automatically.
          </p>
        </div>
      </div>
    );
  }

  const readyToAppendCount = VERIFIED_PUBLIC_LEADS.filter(
    (l) => selectedLeadIds.has(l.leadId) && !duplicateLeadIds.has(l.leadId)
  ).length;
  const readyRoadmapCount = PRODUCT_ROADMAP_ITEMS.filter(
    (i) => !duplicateFeatureIds.has(i.featureId)
  ).length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#167D89] mb-1">
            Google Drive & Sheets Connected {wsEmail ? `· ${wsEmail}` : ''}
          </p>
          <h2 className="text-2xl font-bold text-[#102A43]">
            Healthcare Lead Research & Product Roadmap
          </h2>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void refreshDrive(wsToken)}
            disabled={loadingDrive}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#102A43] bg-white border border-[#DCE4EC] rounded-lg hover:bg-[#EAF5F4] cursor-pointer disabled:opacity-60"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Refresh Drive
          </button>
          <button
            type="button"
            onClick={handleDisconnect}
            className="px-3.5 py-2 text-xs font-medium text-[#5B6B7C] bg-white border border-[#DCE4EC] rounded-lg hover:text-[#DC2626] hover:border-[#FECACA] cursor-pointer"
          >
            Disconnect Sheets
          </button>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-sm text-[#DC2626] flex items-start gap-2.5">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}
      {notice && (
        <div className="p-4 rounded-xl bg-[#EAF5F4] border border-[#BBDCD8] text-sm text-[#102A43] flex items-start gap-2.5">
          <CheckCircle2 className="w-4 h-4 text-[#159B78] shrink-0 mt-0.5" />
          <span>{notice}</span>
        </div>
      )}

      {/* Existing Platform Architecture Reference */}
      <section className="bg-[#102A43] text-white rounded-xl p-5 sm:p-6 space-y-4">
        <div className="space-y-1.5">
          <p className="text-xs font-medium text-[#9FE0D7]">Core Product USP · Centralized Architecture</p>
          <h3 className="text-base sm:text-lg font-bold tracking-tight leading-snug">
            “{EXISTING_PLATFORM_ARCHITECTURE.usp}”
          </h3>
          <p className="text-xs text-white/80 max-w-3xl leading-relaxed">
            {EXISTING_PLATFORM_ARCHITECTURE.summary}
          </p>
        </div>
        <div className="grid md:grid-cols-2 gap-4 pt-3 border-t border-white/15 text-xs">
          <div className="space-y-1.5">
            <p className="font-semibold text-[#9FE0D7]">Centralized Super Admin Control</p>
            <ul className="grid sm:grid-cols-2 gap-x-4 gap-y-1 text-white/85">
              {EXISTING_PLATFORM_ARCHITECTURE.superAdminControls.map((ctrl) => (
                <li key={ctrl}>• {ctrl}</li>
              ))}
            </ul>
          </div>
          <div className="space-y-1.5 md:border-s md:border-white/15 md:ps-4">
            <p className="font-semibold text-[#9FE0D7]">Separate Connected Department Dashboards</p>
            <ul className="grid sm:grid-cols-2 gap-x-4 gap-y-1 text-white/85">
              {EXISTING_PLATFORM_ARCHITECTURE.departmentDashboards.map((dash) => (
                <li key={dash}>• {dash}</li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* Step 1: Live Google Drive Spreadsheet Check (Duplicate Prevention) */}
      <section className="bg-white border border-[#DCE4EC] rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h3 className="text-base font-semibold text-[#102A43] flex items-center gap-2">
              <FolderOpen className="w-4 h-4 text-[#167D89]" />
              1. Inspect Existing Google Spreadsheets
            </h3>
            <p className="text-xs text-[#5B6B7C] mt-0.5">
              Always check existing files first before creating new spreadsheets. Select one as your Lead Database and one as your Product Roadmap.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={requestCreateLeadSheet}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-[#102A43] rounded-lg hover:bg-[#1E3F5E] cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              New Lead Sheet (39 cols)
            </button>
            <button
              type="button"
              onClick={requestCreateRoadmapSheet}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-[#167D89] rounded-lg hover:bg-[#11626C] cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              New Roadmap Sheet (17 cols)
            </button>
          </div>
        </div>

        {/* Linked Targets Summary */}
        <div className="grid md:grid-cols-2 gap-4 pt-2 border-t border-[#DCE4EC]">
          <div className="p-3.5 rounded-lg bg-[#F5F7FA] border border-[#DCE4EC] text-xs space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-[#102A43]">Active Lead Database</span>
              {activeLeadSheet && (
                <a
                  href={activeLeadSheet.spreadsheetUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-[#167D89] hover:underline"
                >
                  Open <ExternalLink className="w-3 h-3" />
                </a>
              )}
            </div>
            {activeLeadSheet ? (
              <div className="space-y-1.5">
                <p className="font-medium text-[#102A43]">{activeLeadSheet.title}</p>
                <div className="flex flex-wrap items-center gap-2">
                  <label className="text-[#5B6B7C]">Tab:</label>
                  <select
                    value={activeLeadTab}
                    onChange={(e) => void handleSwitchTab('lead', e.target.value)}
                    className="px-2 py-1 border border-[#DCE4EC] rounded bg-white text-xs"
                  >
                    {activeLeadSheet.sheets.map((s) => (
                      <option key={s.sheetId} value={s.title}>
                        {s.title}
                      </option>
                    ))}
                  </select>
                  <span className="text-[#5B6B7C] font-mono tabular-nums">
                    {Math.max(0, leadSheetRows.length - 1)} rows · {leadSheetRows[0]?.length || 0} cols
                  </span>
                </div>
              </div>
            ) : (
              <p className="text-[#5B6B7C]">None selected. Click “Use as Leads” on an existing file below or create a new sheet.</p>
            )}
          </div>

          <div className="p-3.5 rounded-lg bg-[#F5F7FA] border border-[#DCE4EC] text-xs space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-[#102A43]">Active Product Roadmap</span>
              {activeRoadmapSheet && (
                <a
                  href={activeRoadmapSheet.spreadsheetUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-[#167D89] hover:underline"
                >
                  Open <ExternalLink className="w-3 h-3" />
                </a>
              )}
            </div>
            {activeRoadmapSheet ? (
              <div className="space-y-1.5">
                <p className="font-medium text-[#102A43]">{activeRoadmapSheet.title}</p>
                <div className="flex flex-wrap items-center gap-2">
                  <label className="text-[#5B6B7C]">Tab:</label>
                  <select
                    value={activeRoadmapTab}
                    onChange={(e) => void handleSwitchTab('roadmap', e.target.value)}
                    className="px-2 py-1 border border-[#DCE4EC] rounded bg-white text-xs"
                  >
                    {activeRoadmapSheet.sheets.map((s) => (
                      <option key={s.sheetId} value={s.title}>
                        {s.title}
                      </option>
                    ))}
                  </select>
                  <span className="text-[#5B6B7C] font-mono tabular-nums">
                    {Math.max(0, roadmapSheetRows.length - 1)} rows · {roadmapSheetRows[0]?.length || 0} cols
                  </span>
                </div>
              </div>
            ) : (
              <p className="text-[#5B6B7C]">None selected. Click “Use as Roadmap” on an existing file below or create a new sheet.</p>
            )}
          </div>
        </div>

        {/* Real Drive Spreadsheet List */}
        <div className="overflow-x-auto border border-[#DCE4EC] rounded-lg">
          <table className="w-full text-xs">
            <thead>
              <tr className="bg-[#F5F7FA] border-b border-[#DCE4EC] text-[#5B6B7C]">
                <th className="text-start font-medium px-4 py-2.5">Spreadsheet Name</th>
                <th className="text-start font-medium px-3 py-2.5">Last Modified</th>
                <th className="text-end font-medium px-4 py-2.5">Select Role</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#DCE4EC]">
              {loadingDrive && (
                <tr>
                  <td colSpan={3} className="px-4 py-6 text-center text-[#5B6B7C]">
                    Loading spreadsheets from Google Drive...
                  </td>
                </tr>
              )}
              {!loadingDrive && driveFiles.length === 0 && (
                <tr>
                  <td colSpan={3} className="px-4 py-6 text-center text-[#5B6B7C]">
                    No Google Spreadsheets found in your Drive yet. Use the buttons above to create the Lead Database and Product Roadmap sheets.
                  </td>
                </tr>
              )}
              {!loadingDrive &&
                driveFiles.map((f) => (
                  <tr key={f.id} className="hover:bg-[#F5F7FA]/60">
                    <td className="px-4 py-2.5 font-medium text-[#102A43]">
                      <div className="flex items-center gap-2">
                        <FileSpreadsheet className="w-3.5 h-3.5 text-[#167D89] shrink-0" />
                        <span className="truncate max-w-md">{f.name}</span>
                      </div>
                    </td>
                    <td className="px-3 py-2.5 text-[#5B6B7C] font-mono tabular-nums whitespace-nowrap">
                      {f.modifiedTime ? new Date(f.modifiedTime).toLocaleDateString() : '—'}
                    </td>
                    <td className="px-4 py-2.5 text-end whitespace-nowrap space-x-2">
                      <button
                        type="button"
                        disabled={inspectingId === f.id}
                        onClick={() => void handleInspectAs(f.id, 'lead')}
                        className="px-2.5 py-1 border border-[#DCE4EC] rounded bg-white text-[#102A43] hover:bg-[#EAF5F4] cursor-pointer disabled:opacity-50"
                      >
                        Use as Leads
                      </button>
                      <button
                        type="button"
                        disabled={inspectingId === f.id}
                        onClick={() => void handleInspectAs(f.id, 'roadmap')}
                        className="px-2.5 py-1 border border-[#DCE4EC] rounded bg-white text-[#167D89] hover:bg-[#EAF5F4] cursor-pointer disabled:opacity-50"
                      >
                        Use as Roadmap
                      </button>
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Step 2: Verified Rawalpindi & Islamabad Leads */}
      <section className="bg-white border border-[#DCE4EC] rounded-xl overflow-hidden">
        <div className="p-5 border-b border-[#DCE4EC] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h3 className="text-base font-semibold text-[#102A43]">
              2. Verified Public Leads — Rawalpindi & Islamabad ({VERIFIED_PUBLIC_LEADS.length})
            </h3>
            <p className="text-xs text-[#5B6B7C] mt-0.5">
              Publicly verified contacts only. Missing emails or handles remain blank. Duplicate matches against your active sheet are flagged automatically.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={cityFilter}
              onChange={(e) => setCityFilter(e.target.value as typeof cityFilter)}
              className="px-2.5 py-1.5 text-xs border border-[#DCE4EC] rounded-lg bg-white"
            >
              <option value="all">All Cities</option>
              <option value="Islamabad">Islamabad</option>
              <option value="Rawalpindi">Rawalpindi</option>
            </select>
            <select
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value as typeof priorityFilter)}
              className="px-2.5 py-1.5 text-xs border border-[#DCE4EC] rounded-lg bg-white"
            >
              <option value="all">All Priorities</option>
              <option value="High">High Priority</option>
              <option value="Medium">Medium Priority</option>
              <option value="Low">Low Priority</option>
            </select>
            <button
              type="button"
              disabled={!activeLeadSheet || readyToAppendCount === 0}
              onClick={requestAppendLeads}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-[#167D89] rounded-lg hover:bg-[#11626C] cursor-pointer disabled:opacity-50"
            >
              <Send className="w-3.5 h-3.5" />
              Save {readyToAppendCount} Selected to Sheet
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="bg-[#F5F7FA] border-b border-[#DCE4EC] text-[#5B6B7C]">
                <th className="px-4 py-3 text-start w-10">Pick</th>
                <th className="px-3 py-3 text-start font-medium">Business & Category</th>
                <th className="px-3 py-3 text-start font-medium">Location</th>
                <th className="px-3 py-3 text-start font-medium">Verified Contact</th>
                <th className="px-3 py-3 text-start font-medium">Priority / Status</th>
                <th className="px-4 py-3 text-end font-medium">Details & Draft</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#DCE4EC]">
              {filteredLeads.map((lead) => {
                const isDupe = duplicateLeadIds.has(lead.leadId);
                return (
                  <tr key={lead.leadId} className="hover:bg-[#F5F7FA]/60">
                    <td className="px-4 py-3">
                      <input
                        type="checkbox"
                        disabled={isDupe}
                        checked={selectedLeadIds.has(lead.leadId) && !isDupe}
                        onChange={() => toggleLeadSelection(lead.leadId)}
                      />
                    </td>
                    <td className="px-3 py-3">
                      <div className="font-semibold text-[#102A43]">{lead.businessName}</div>
                      <div className="text-[#5B6B7C]">
                        {lead.leadId} · {lead.businessCategory}
                      </div>
                    </td>
                    <td className="px-3 py-3 text-[#243447] whitespace-nowrap">
                      {lead.area}, {lead.city}
                    </td>
                    <td className="px-3 py-3 font-mono text-[11px] text-[#243447]">
                      <div>{lead.phone || '—'}</div>
                      <div className="text-[#5B6B7C]">{lead.email || 'Email pending'}</div>
                    </td>
                    <td className="px-3 py-3 whitespace-nowrap">
                      <span
                        className={`font-semibold ${
                          lead.leadPriority === 'High'
                            ? 'text-[#167D89]'
                            : lead.leadPriority === 'Medium'
                              ? 'text-[#D97706]'
                              : 'text-[#5B6B7C]'
                        }`}
                      >
                        {lead.leadPriority}
                      </span>
                      <span className="text-[#5B6B7C]">
                        {' '}· {isDupe ? 'Already in Sheet' : 'Ready'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-end whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => {
                          setActiveLeadDetail(lead);
                          setCopiedDraft(false);
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1 border border-[#DCE4EC] rounded bg-white text-[#102A43] hover:bg-[#EAF5F4] cursor-pointer"
                      >
                        <Search className="w-3 h-3" />
                        Inspect & Draft
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Step 3: Separate Product Roadmap & Feature Suggestions Register */}
      <section className="bg-white border border-[#DCE4EC] rounded-xl overflow-hidden">
        <div className="p-5 border-b border-[#DCE4EC] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h3 className="text-base font-semibold text-[#102A43]">
              3. System Capabilities, Customizations & Roadmap ({PRODUCT_ROADMAP_ITEMS.length})
            </h3>
            <p className="text-xs text-[#5B6B7C] mt-0.5">
              Classifies every recommendation strictly as Existing feature, Existing feature requiring configuration, Additional customization, New development, or External integration required.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={classificationFilter}
              onChange={(e) =>
                setClassificationFilter(e.target.value as 'all' | RecommendationClassification)
              }
              className="px-2.5 py-1.5 text-xs border border-[#DCE4EC] rounded-lg bg-white"
            >
              <option value="all">All Classifications</option>
              {CLASSIFICATION_LABELS.map((label) => (
                <option key={label} value={label}>
                  {label}
                </option>
              ))}
            </select>
            <button
              type="button"
              disabled={!activeRoadmapSheet || readyRoadmapCount === 0}
              onClick={requestAppendRoadmap}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-[#102A43] rounded-lg hover:bg-[#1E3F5E] cursor-pointer disabled:opacity-50"
            >
              <Send className="w-3.5 h-3.5" />
              Sync {readyRoadmapCount} Item(s) to Roadmap Sheet
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="bg-[#F5F7FA] border-b border-[#DCE4EC] text-[#5B6B7C]">
                <th className="px-4 py-3 text-start font-medium">ID / Feature</th>
                <th className="px-3 py-3 text-start font-medium">Department / Target</th>
                <th className="px-3 py-3 text-start font-medium">Classification</th>
                <th className="px-3 py-3 text-start font-medium">Complexity · Priority</th>
                <th className="px-4 py-3 text-start font-medium">Next Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#DCE4EC]">
              {filteredRoadmapItems.map((item) => {
                const existsInSheet = duplicateFeatureIds.has(item.featureId);
                const statusColor =
                  item.status === 'Existing feature'
                    ? 'text-[#159B78]'
                    : item.status === 'Existing feature requiring configuration'
                      ? 'text-[#167D89]'
                      : item.status === 'Additional customization'
                        ? 'text-[#102A43]'
                        : item.status === 'New development'
                          ? 'text-[#D97706]'
                          : 'text-[#5B6B7C]';
                return (
                  <tr key={item.featureId} className="hover:bg-[#F5F7FA]/60">
                    <td className="px-4 py-3">
                      <div className="font-semibold text-[#102A43]">{item.featureName}</div>
                      <div className="text-[#5B6B7C] font-mono">
                        {item.featureId}
                        {existsInSheet ? ' · In Sheet' : ''}
                      </div>
                    </td>
                    <td className="px-3 py-3 text-[#243447]">
                      <div>{item.department}</div>
                      <div className="text-[#5B6B7C]">{item.targetBusinessType}</div>
                    </td>
                    <td className={`px-3 py-3 font-semibold ${statusColor}`}>
                      {item.status}
                    </td>
                    <td className="px-3 py-3 whitespace-nowrap text-[#5B6B7C]">
                      {item.complexity} · {item.priority}
                    </td>
                    <td className="px-4 py-3 text-[#243447] max-w-xs">{item.nextAction}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Lead Detail & Personalized Outreach Draft Modal */}
      {activeLeadDetail && (
        <div className="fixed inset-0 z-50 bg-[#102A43]/50 flex items-center justify-center p-4">
          <div className="bg-white border border-[#DCE4EC] rounded-2xl max-w-3xl w-full max-h-[88vh] overflow-y-auto p-6 space-y-5">
            <div className="flex items-start justify-between gap-4 border-b border-[#DCE4EC] pb-4">
              <div>
                <p className="text-xs font-mono text-[#167D89]">
                  {activeLeadDetail.leadId} · {activeLeadDetail.city} ({activeLeadDetail.area})
                </p>
                <h3 className="text-xl font-bold text-[#102A43] mt-0.5">
                  {activeLeadDetail.businessName}
                </h3>
                <p className="text-xs text-[#5B6B7C] mt-0.5">{activeLeadDetail.specialty}</p>
              </div>
              <button
                type="button"
                onClick={() => setActiveLeadDetail(null)}
                className="p-1.5 text-[#5B6B7C] hover:text-[#102A43] cursor-pointer"
                aria-label="Close"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid sm:grid-cols-2 gap-4 text-xs">
              <div>
                <p className="font-semibold text-[#102A43]">Address & Website</p>
                <p className="text-[#5B6B7C] mt-0.5">{activeLeadDetail.fullAddress}</p>
                {activeLeadDetail.website && (
                  <a
                    href={activeLeadDetail.website}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-[#167D89] hover:underline mt-1"
                  >
                    {activeLeadDetail.website} <ExternalLink className="w-3 h-3" />
                  </a>
                )}
              </div>
              <div>
                <p className="font-semibold text-[#102A43]">Verified Contacts</p>
                <p className="font-mono text-[#243447] mt-0.5">{activeLeadDetail.phone}</p>
                <p className="font-mono text-[#5B6B7C]">{activeLeadDetail.email || 'Not publicly listed'}</p>
                {activeLeadDetail.whatsapp && (
                  <p className="font-mono text-[#167D89]">WA: {activeLeadDetail.whatsapp}</p>
                )}
              </div>
            </div>

            <div className="space-y-3 text-xs leading-relaxed border-t border-[#DCE4EC] pt-4">
              <div>
                <p className="font-semibold text-[#102A43]">Departments Identified</p>
                <p className="text-[#243447]">{activeLeadDetail.departmentsIdentified}</p>
              </div>
              <div>
                <p className="font-semibold text-[#102A43]">Verified Observation</p>
                <p className="text-[#243447]">{activeLeadDetail.verifiedObservations}</p>
              </div>
              <div>
                <p className="font-semibold text-[#102A43]">Potential Challenge (Unconfirmed)</p>
                <p className="text-[#5B6B7C]">{activeLeadDetail.potentialChallenges}</p>
              </div>
              <div>
                <p className="font-semibold text-[#102A43]">Discovery Questions</p>
                <p className="text-[#243447]">{activeLeadDetail.discoveryQuestions}</p>
              </div>
              <div>
                <p className="font-semibold text-[#102A43]">Recommended Modules (Classified)</p>
                <p className="text-[#243447]">{activeLeadDetail.recommendedModules}</p>
              </div>
              <div>
                <p className="font-semibold text-[#102A43]">Recommended Forms (Classified)</p>
                <p className="text-[#243447]">{activeLeadDetail.recommendedForms}</p>
              </div>
              <div className="p-3 rounded-lg bg-[#EAF5F4]/60 border border-[#BBDCD8]">
                <p className="font-semibold text-[#159B78]">Existing Platform Features Relevant to This Business</p>
                <p className="text-[#102A43] mt-0.5">{activeLeadDetail.existingFeatures}</p>
              </div>
              <div>
                <p className="font-semibold text-[#102A43]">Additional Customization / New Development (Only Gaps)</p>
                <p className="text-[#243447]">{activeLeadDetail.proposedNewFeatures}</p>
              </div>
              <div>
                <p className="font-semibold text-[#102A43]">External Integration Requirements</p>
                <p className="text-[#5B6B7C]">{activeLeadDetail.integrationRequirements}</p>
              </div>
            </div>

            <div className="bg-[#F5F7FA] border border-[#DCE4EC] rounded-xl p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold text-[#102A43]">
                  Personalized Outreach Draft (NOT sent — review before sending)
                </p>
                <button
                  type="button"
                  onClick={() => {
                    void navigator.clipboard.writeText(activeLeadDetail.outreachDraft);
                    setCopiedDraft(true);
                    window.setTimeout(() => setCopiedDraft(false), 2000);
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-white bg-[#102A43] rounded hover:bg-[#1E3F5E] cursor-pointer"
                >
                  <Copy className="w-3 h-3" />
                  {copiedDraft ? 'Copied' : 'Copy Draft'}
                </button>
              </div>
              <pre className="whitespace-pre-wrap font-sans text-xs text-[#243447] leading-relaxed">
                {activeLeadDetail.outreachDraft}
              </pre>
            </div>
          </div>
        </div>
      )}

      {/* Mandatory Explicit Confirmation Modal for Every Google Sheets Mutation */}
      {pendingConfirm && (
        <div className="fixed inset-0 z-50 bg-[#102A43]/50 flex items-center justify-center p-4">
          <div className="bg-white border border-[#DCE4EC] rounded-2xl max-w-md w-full p-6 space-y-4">
            <h3 className="text-lg font-bold text-[#102A43]">{pendingConfirm.title}</h3>
            <p className="text-sm text-[#5B6B7C] leading-relaxed">{pendingConfirm.description}</p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={mutating}
                onClick={() => setPendingConfirm(null)}
                className="px-4 py-2 text-xs font-medium text-[#102A43] border border-[#DCE4EC] bg-white rounded-lg hover:bg-[#F5F7FA] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={mutating}
                onClick={() => void runConfirmedAction()}
                className="px-4 py-2 text-xs font-semibold text-white bg-[#167D89] rounded-lg hover:bg-[#11626C] cursor-pointer disabled:opacity-60"
              >
                {mutating ? 'Saving...' : pendingConfirm.confirmLabel}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
