const KEY_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function randomSegment(length: number): string {
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  let output = '';
  for (let i = 0; i < length; i++) {
    const byte = bytes[i] ?? 0;
    const index = byte % KEY_ALPHABET.length;
    output += KEY_ALPHABET.charAt(index);
  }
  return output;
}

/**
 * Genera una clave de licencia con formato STLH-XXXX-XXXX-XXXX-XXXX
 * usando CSPRNG (Web Crypto API) sin caracteres ambiguos (0/O, 1/I).
 */
export function generateLicenseKey(prefix = 'STLH'): string {
  const cleanPrefix =
    prefix
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, '')
      .slice(0, 6) || 'STLH';

  return `${cleanPrefix}-${randomSegment(4)}-${randomSegment(4)}-${randomSegment(4)}-${randomSegment(4)}`;
}

/**
 * Normaliza un hash SHA-256 hexadecimal a minúsculas.
 */
export function normalizeSha256Hex(raw: string): string {
  return raw.trim().toLowerCase();
}
