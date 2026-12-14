import { NextRequest, NextResponse } from 'next/server';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Requested-With',
  'Cache-Control': 'no-store, no-cache, must-revalidate, max-age=0',
};

interface HighlightEventItem {
  seq: number;
  eventId: string;
  command: 'show' | 'hide';
  data?: any;
  updatedAt: number;
}

interface HighlightStoreState {
  seq: number;
  eventId: string;
  command: 'show' | 'hide';
  data?: any;
  events: HighlightEventItem[];
  overlayConfig?: Record<string, any> | null;
  configVersion: number;
  updatedAt: number;
}

const MAX_ROOM_STORES = 500;

const globalForHighlight = globalThis as typeof globalThis & {
  __multichatHighlightStores?: Map<string, HighlightStoreState>;
};

function sanitizeRoomKey(raw?: string | null): string {
  const cleaned = (raw || '').trim();
  if (!cleaned) return 'default';
  return cleaned.slice(0, 128);
}

function getRoomStore(roomKey: string): HighlightStoreState {
  if (!globalForHighlight.__multichatHighlightStores) {
    globalForHighlight.__multichatHighlightStores = new Map();
  }
  const stores = globalForHighlight.__multichatHighlightStores;
  let state = stores.get(roomKey);
  if (!state) {
    if (stores.size >= MAX_ROOM_STORES) {
      const oldestKey = stores.keys().next().value;
      if (oldestKey) stores.delete(oldestKey);
    }
    state = {
      seq: 0,
      eventId: 'initial',
      command: 'hide',
      data: null,
      events: [],
      overlayConfig: null,
      configVersion: 0,
      updatedAt: Date.now(),
    };
    stores.set(roomKey, state);
  } else {
    // Refresh insertion order for basic LRU eviction
    stores.delete(roomKey);
    stores.set(roomKey, state);
  }
  return state;
}

export async function OPTIONS() {
  return new NextResponse(null, {
    status: 204,
    headers: corsHeaders,
  });
}

export async function GET(req: NextRequest) {
  const roomKey = sanitizeRoomKey(
    req.nextUrl.searchParams.get('key') ||
      req.nextUrl.searchParams.get('uid') ||
      req.nextUrl.searchParams.get('room')
  );
  const state = getRoomStore(roomKey);
  const sinceSeqParam = req.nextUrl.searchParams.get('sinceSeq');
  const sinceSeq = sinceSeqParam !== null ? parseInt(sinceSeqParam, 10) : NaN;
  const pendingEvents =
    !isNaN(sinceSeq) && sinceSeq >= 0
      ? state.events.filter((ev) => ev.seq > sinceSeq)
      : state.events;

  return NextResponse.json(
    {
      success: true,
      roomKey,
      seq: state.seq,
      eventId: state.eventId,
      command: state.command,
      data: state.data,
      events: pendingEvents,
      overlayConfig: state.overlayConfig,
      configVersion: state.configVersion,
      updatedAt: state.updatedAt,
    },
    { headers: corsHeaders }
  );
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const roomKey = sanitizeRoomKey(
      req.nextUrl.searchParams.get('key') ||
        req.nextUrl.searchParams.get('uid') ||
        req.nextUrl.searchParams.get('room') ||
        body?.key ||
        body?.roomKey
    );
    const state = getRoomStore(roomKey);
    const incomingCmd = body?.command;

    if (body?.overlayConfig && typeof body.overlayConfig === 'object') {
      state.overlayConfig = {
        ...(state.overlayConfig || {}),
        ...body.overlayConfig,
      };
      state.configVersion += 1;
    }

    if (incomingCmd === 'config') {
      state.updatedAt = Date.now();
      return NextResponse.json(
        {
          success: true,
          roomKey,
          seq: state.seq,
          eventId: state.eventId,
          command: state.command,
          data: state.data,
          overlayConfig: state.overlayConfig,
          configVersion: state.configVersion,
          updatedAt: state.updatedAt,
        },
        { headers: corsHeaders }
      );
    }

    const command: 'show' | 'hide' = incomingCmd === 'hide' ? 'hide' : 'show';
    const data = command === 'show' ? body?.data || null : null;
    const eventId =
      typeof body?.eventId === 'string' && body.eventId.trim()
        ? body.eventId.trim()
        : `hl_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;

    const now = Date.now();
    state.seq += 1;
    state.eventId = eventId;
    state.command = command;
    state.data = data;
    state.updatedAt = now;

    if (command === 'hide') {
      // Clear active event history once hidden, keeping just this hide marker
      state.events = [{ seq: state.seq, eventId, command, data: null, updatedAt: now }];
    } else {
      state.events.push({ seq: state.seq, eventId, command, data, updatedAt: now });
      if (state.events.length > 30) {
        state.events = state.events.slice(-30);
      }
    }

    return NextResponse.json(
      {
        success: true,
        roomKey,
        seq: state.seq,
        eventId: state.eventId,
        command: state.command,
        data: state.data,
        overlayConfig: state.overlayConfig,
        configVersion: state.configVersion,
        updatedAt: state.updatedAt,
      },
      { headers: corsHeaders }
    );
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Invalid highlight payload' },
      { status: 400, headers: corsHeaders }
    );
  }
}
