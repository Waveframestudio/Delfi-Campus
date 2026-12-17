import { supabase } from '../lib/supabase';

const MAX_BYTES = 5 * 1024 * 1024;
const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];

export async function uploadPaymentProof(userId, file) {
  if (!userId || !file) throw new Error('Archivo o usuario inválido.');
  if (file.size > MAX_BYTES) {
    throw new Error('El comprobante supera el tamaño máximo de 5 MB.');
  }
  if (!ALLOWED_TYPES.includes(file.type)) {
    throw new Error('Formato no permitido. Usa JPG, PNG, WEBP o PDF.');
  }

  const ext = file.name.split('.').pop()?.toLowerCase() || 'bin';
  const fileName = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
  const path = `${userId}/${fileName}`;

  const { error } = await supabase.storage
    .from('payment-proofs')
    .upload(path, file, { upsert: true, contentType: file.type });

  if (error) throw error;
  return path;
}

export async function getSignedProofUrl(path) {
  if (!path) return '';
  const { data, error } = await supabase.storage
    .from('payment-proofs')
    .createSignedUrl(path, 300);

  if (error) throw error;
  return data?.signedUrl || '';
}
