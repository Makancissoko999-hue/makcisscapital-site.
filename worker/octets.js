// Décodage rapide d'une image en base64 (une simple boucle : bien moins de calcul que Array.from avec une fonction par caractère).
export function octets(b64) {
  const bin = atob(b64), n = bin.length, out = new Uint8Array(n);
  for (let i = 0; i < n; i++) out[i] = bin.charCodeAt(i);
  return out;
}
