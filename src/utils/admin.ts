import type { User } from 'firebase/auth';
import { sendEmailVerification } from 'firebase/auth';

export const adminId = 'o5WHNPDdhmhl6Dwm3ZZBAJZWvzw1';

export function adminAccount(user: User | null) {
  return user?.uid === adminId && user.email === 'xandyomg@outlook.com.br';
}

export function isReaderAdmin(user: User | null) {
  return adminAccount(user) && user?.emailVerified === true;
}

export async function verifyAdmin(user: User) {
  if (!adminAccount(user)) return;
  try {
    await user.reload();
    if (user.emailVerified) {
      await user.getIdToken(true);
      location.reload();
      return;
    }
    await sendEmailVerification(user);
    alert('Abra o link enviado ao seu e-mail. Depois volte aqui e clique de novo em Confirmar acesso para abrir o painel.');
  } catch {
    alert('Não foi possível confirmar agora. Confira a caixa de entrada e o spam ou tente novamente em alguns minutos.');
  }
}
