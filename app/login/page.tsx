import { authenticate } from './actions';

const messages: Record<string, string> = {
  dados: 'Indique o email e uma palavra-passe com pelo menos 8 caracteres.',
  falhou: 'Não foi possível entrar. Verifique o email e a palavra-passe.',
  registo: 'Não foi possível criar a conta. Tente novamente.',
  email: 'Verifique o seu email para confirmar a conta.',
  link: 'A ligação expirou ou é inválida. Entre ou registe-se novamente.',
};

export default async function Login({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const { m } = await searchParams;
  return (
    <main className="mx-auto max-w-sm p-6">
      <h1 className="text-2xl font-semibold text-navy">Mizan Finance</h1>
      {m && messages[m] && <p role="status" className="mt-4 rounded bg-white p-3">{messages[m]}</p>}
      <form action={authenticate} className="mt-6 grid gap-3">
        <label>Email<input className="field" name="email" type="email" autoComplete="email" required /></label>
        <label>Palavra-passe<input className="field" name="password" type="password" minLength={8} autoComplete="current-password" required /></label>
        <button className="btn bg-emerald text-white" name="intent" value="signin">Entrar</button>
        <button className="btn border border-navy text-navy" name="intent" value="signup">Criar conta</button>
      </form>
    </main>
  );
}
