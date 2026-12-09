const { PrismaClient } = require('@prisma/client');
const { createClient } = require('@supabase/supabase-js');

const prisma = new PrismaClient();

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://ahffszodoxouupmljatx.supabase.co';
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || 'sb_publishable_bnlbcxZQXOQ-YHt79LsgTg_JS5MUroH';
const supabase = createClient(supabaseUrl, supabaseKey);

async function main() {
  const [,, command, arg1, arg2] = process.argv;

  if (command === 'list') {
    const users = await prisma.user.findMany({
      select: { id: true, authUserId: true, email: true, name: true, role: true, planTier: true }
    });
    console.log('\n--- USUÁRIOS NO BANCO DE DADOS (public."User") ---');
    console.table(users);

    const authUsers = await prisma.$queryRaw`
      SELECT id, email, email_confirmed_at, raw_user_meta_data 
      FROM auth.users
    `;
    console.log('\n--- CONTAS NO SUPABASE AUTH (auth.users) ---');
    console.log(authUsers);
    return;
  }

  if (command === 'set-password') {
    const email = (arg1 || '').trim().toLowerCase();
    const newPassword = (arg2 || '').trim();

    if (!email || !newPassword) {
      console.error('Uso: node manage_auth_user.js set-password <email> <nova_senha>');
      process.exit(1);
    }

    if (newPassword.length < 6) {
      console.error('A senha deve ter pelo menos 6 caracteres.');
      process.exit(1);
    }

    console.log(`Definindo senha para ${email}...`);

    const result = await prisma.$executeRaw`
      UPDATE auth.users 
      SET encrypted_password = extensions.crypt(${newPassword}, extensions.gen_salt('bf')),
          email_confirmed_at = COALESCE(email_confirmed_at, now()),
          raw_user_meta_data = raw_user_meta_data || '{"password_reset_required": false}'::jsonb
      WHERE lower(email) = ${email}
    `;

    if (result === 0) {
      console.error(`Nenhuma conta encontrada em auth.users com o e-mail: ${email}`);
    } else {
      console.log(`✅ Sucesso! Senha atualizada e confirmada para ${email}.`);
      console.log(`Você já pode entrar no app ou web com a nova senha.`);
    }
    return;
  }

  if (command === 'reset-email') {
    const email = (arg1 || '').trim().toLowerCase();
    if (!email) {
      console.error('Uso: node manage_auth_user.js reset-email <email>');
      process.exit(1);
    }

    console.log(`Disparando e-mail de recuperação para ${email}...`);
    const { error } = await supabase.auth.resetPasswordForEmail(email);
    if (error) {
      console.error('Falha ao enviar e-mail:', error.message);
    } else {
      console.log(`✅ E-mail de redefinição enviado com sucesso para ${email}.`);
    }
    return;
  }

  console.log(`
Uso do utilitário:
  node manage_auth_user.js list
  node manage_auth_user.js set-password <email> <nova_senha>
  node manage_auth_user.js reset-email <email>
  `);
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());

