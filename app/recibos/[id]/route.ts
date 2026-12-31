import { NextResponse, type NextRequest } from 'next/server';
import { supabaseServer } from '../../../lib/supabase';

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const db = await supabaseServer();
  const { data } = await db.from('attachments').select('path').eq('id', (await params).id).single();
  const signed = data && (await db.storage.from('receipts').createSignedUrl(data.path, 60)).data?.signedUrl;
  return signed ? NextResponse.redirect(signed) : new Response('Recibo não encontrado', { status: 404 });
}
