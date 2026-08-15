/**
 * Genera una contraseña temporal legible (evita caracteres ambiguos como 0/O, 1/l)
 * para que el admin pueda dictarla o escribirla a mano sin confusiones.
 */
export function generarPasswordTemporal(): string {
  const letras = 'ABCDEFGHJKMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz';
  const numeros = '23456789';
  const alfabeto = letras + numeros;

  let resultado = '';
  for (let i = 0; i < 10; i++) {
    resultado += alfabeto[Math.floor(Math.random() * alfabeto.length)];
  }
  // Garantiza al menos un número, para cumplir políticas de contraseña típicas.
  return resultado + numeros[Math.floor(Math.random() * numeros.length)];
}
