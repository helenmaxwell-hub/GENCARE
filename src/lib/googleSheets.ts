import {
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  type User,
} from 'firebase/auth';
import { auth } from './firebase';

const WORKSPACE_SCOPES = [
  'https://www.googleapis.com/auth/spreadsheets',
  'https://www.googleapis.com/auth/drive.readonly',
] as const;

// In-memory cache only — never store OAuth access tokens in localStorage or sessionStorage.
let cachedAccessToken: string | null = null;
let isConnecting = false;

export interface DriveSpreadsheetItem {
  id: string;
  name: string;
  modifiedTime?: string;
  webViewLink?: string;
}

export interface SpreadsheetMetadata {
  spreadsheetId: string;
  title: string;
  spreadsheetUrl: string;
  sheets: Array<{
    sheetId: number;
    title: string;
    rowCount: number;
    columnCount: number;
  }>;
}

export function initWorkspaceAuthListener(onCleared?: () => void): () => void {
  return onAuthStateChanged(auth, (user) => {
    if (!user && !isConnecting) {
      cachedAccessToken = null;
      onCleared?.();
    }
  });
}

export function getWorkspaceAccessToken(): string | null {
  return cachedAccessToken;
}

export function clearWorkspaceAccessToken(): void {
  cachedAccessToken = null;
}

export async function connectGoogleWorkspace(): Promise<{ user: User; accessToken: string }> {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  for (const scope of WORKSPACE_SCOPES) {
    provider.addScope(scope);
  }

  isConnecting = true;
  try {
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error('Could not obtain Google Sheets access permission. Please try again.');
    }
    cachedAccessToken = credential.accessToken;
    return { user: result.user, accessToken: credential.accessToken };
  } finally {
    isConnecting = false;
  }
}

async function handleGoogleResponse<T>(res: Response, fallbackMsg: string): Promise<T> {
  if (res.status === 401) {
    cachedAccessToken = null;
    throw new Error('AUTH_EXPIRED');
  }
  const data = (await res.json().catch(() => ({}))) as { error?: { message?: string } };
  if (!res.ok) {
    throw new Error(data.error?.message || fallbackMsg);
  }
  return data as T;
}

export async function listDriveSpreadsheets(token: string): Promise<DriveSpreadsheetItem[]> {
  const q = encodeURIComponent(
    "mimeType='application/vnd.google-apps.spreadsheet' and trashed=false"
  );
  const fields = encodeURIComponent('files(id,name,modifiedTime,webViewLink)');
  const res = await fetch(
    `https://www.googleapis.com/drive/v3/files?q=${q}&fields=${fields}&orderBy=modifiedTime%20desc&pageSize=30`,
    {
      headers: { Authorization: `Bearer ${token}` },
    }
  );
  const data = await handleGoogleResponse<{ files?: DriveSpreadsheetItem[] }>(
    res,
    'Unable to list Google Sheets from Google Drive.'
  );
  return data.files || [];
}

export async function getSpreadsheetMetadata(
  token: string,
  spreadsheetId: string
): Promise<SpreadsheetMetadata> {
  const fields = encodeURIComponent(
    'spreadsheetId,spreadsheetUrl,properties.title,sheets(properties(sheetId,title,gridProperties(rowCount,columnCount)))'
  );
  const res = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}?fields=${fields}`,
    {
      headers: { Authorization: `Bearer ${token}` },
    }
  );
  const raw = await handleGoogleResponse<{
    spreadsheetId: string;
    spreadsheetUrl: string;
    properties?: { title?: string };
    sheets?: Array<{
      properties?: {
        sheetId?: number;
        title?: string;
        gridProperties?: { rowCount?: number; columnCount?: number };
      };
    }>;
  }>(res, 'Unable to read spreadsheet structure.');

  return {
    spreadsheetId: raw.spreadsheetId,
    title: raw.properties?.title || 'Untitled Spreadsheet',
    spreadsheetUrl: raw.spreadsheetUrl || `https://docs.google.com/spreadsheets/d/${raw.spreadsheetId}`,
    sheets: (raw.sheets || []).map((s) => ({
      sheetId: s.properties?.sheetId ?? 0,
      title: s.properties?.title || 'Sheet1',
      rowCount: s.properties?.gridProperties?.rowCount ?? 0,
      columnCount: s.properties?.gridProperties?.columnCount ?? 0,
    })),
  };
}

export async function readSheetValues(
  token: string,
  spreadsheetId: string,
  sheetTitle: string,
  cellRange = 'A1:AM250'
): Promise<string[][]> {
  const escapedTab = `'${sheetTitle.replace(/'/g, "''")}'!${cellRange}`;
  const res = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(escapedTab)}`,
    {
      headers: { Authorization: `Bearer ${token}` },
    }
  );
  const data = await handleGoogleResponse<{ values?: string[][] }>(
    res,
    'Unable to read spreadsheet values.'
  );
  return data.values || [];
}

export async function createSpreadsheetWithHeaders(
  token: string,
  title: string,
  sheetTabTitle: string,
  headers: string[]
): Promise<SpreadsheetMetadata> {
  const createRes = await fetch('https://sheets.googleapis.com/v4/spreadsheets', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      properties: { title },
      sheets: [
        {
          properties: {
            title: sheetTabTitle,
            gridProperties: {
              rowCount: 200,
              columnCount: Math.max(headers.length, 20),
              frozenRowCount: 1,
            },
          },
        },
      ],
    }),
  });

  const created = await handleGoogleResponse<{
    spreadsheetId: string;
    spreadsheetUrl: string;
  }>(createRes, 'Unable to create spreadsheet.');

  const headerRange = `'${sheetTabTitle.replace(/'/g, "''")}'!A1`;
  const valRes = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(created.spreadsheetId)}/values/${encodeURIComponent(headerRange)}?valueInputOption=USER_ENTERED`,
    {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ values: [headers] }),
    }
  );
  await handleGoogleResponse(valRes, 'Spreadsheet created, but unable to write column headers.');

  return getSpreadsheetMetadata(token, created.spreadsheetId);
}

export async function appendRowsToSheet(
  token: string,
  spreadsheetId: string,
  sheetTitle: string,
  rows: string[][]
): Promise<number> {
  const range = `'${sheetTitle.replace(/'/g, "''")}'!A1`;
  const res = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(range)}:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ values: rows }),
    }
  );
  const data = await handleGoogleResponse<{ updates?: { updatedRows?: number } }>(
    res,
    'Unable to append rows to the Google Sheet.'
  );
  return data.updates?.updatedRows ?? rows.length;
}
