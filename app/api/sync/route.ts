import { NextResponse, type NextRequest } from 'next/server';
import { parseMT } from '../../../lib/money';
import { supabaseServer } from '../../../lib/supabase';

export async function GET() {
  const db = await supabaseServer();
  const [{ data: auth }, { data: accounts }, { data: funds }] = await Promise.all([
    db.auth.getUser(),
    db.from('account_balances').select('id, name').eq('is_active', true),
    db.from('fund_balances').select('id, name'),
  ]);
  return NextResponse.json({ user: auth.user?.id, accounts, funds });
}

export async function POST(req: NextRequest) {
  if (!req.headers.get('content-type')?.startsWith('application/json')) return NextResponse.json({}, { status: 415 });
  const i = await req.json();
  let amount: string;
  try { amount = parseMT(String(i.amount)).toString(); } catch { return NextResponse.json({ error: 'valor inválido' }, { status: 422 }); }
  const { error } = await (await supabaseServer()).rpc('record_operation', {
    p_type: 'expense', p_amount: amount, p_account: i.account, p_fund: i.fund, p_to_account: null, p_to_fund: null,
    p_fee: 0, p_text: i.text, p_date: i.date, p_key: i.key,
  });
  if (!error) return NextResponse.json({});
  const refused = error.code === 'P0001' || error.code?.startsWith('23');
  return NextResponse.json({ error: error.message }, { status: refused ? 422 : 503 });
}
