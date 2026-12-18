# Registro con mail y contraseña: configuración

El código vive en `src/features/auth` (formulario en `/login`, `/login/check-email`,
`/login/forgot`, `/auth/confirm` y `/auth/new-password`). Para que funcione en prod
hace falta esta configuración, que no está en el repo.

## 1. Resend
1. Domains > Add domain: `usekibo.app`.
2. Cargar en Cloudflare (DNS de `usekibo.app`) los registros que muestra Resend
   (DKIM, SPF y MX del subdominio `send`). Sin proxy: nube gris.
3. Verify hasta que diga Verified.
4. API Keys > crear una con "Sending access".

## 2. Supabase (proyecto kibo-dev)
- **Authentication > Emails > SMTP Settings**: Custom SMTP encendido.
  Host `smtp.resend.com`, port `465`, user `resend`, password = API key de Resend,
  remitente `no-reply@usekibo.app`, nombre "Kibo".
- **Sign In / Providers > Email**: activado, "Confirm email" encendido,
  largo mínimo de contraseña 8.
- **URL Configuration**: Site URL `https://usekibo.app`. En Redirect URLs agregar
  `https://usekibo.app/**` y, para probar en previews,
  `https://kibo-dev-*-cucho-corp.vercel.app/**`. Las plantillas mandan el enlace a
  la URL que pidió la app, y Supabase solo la respeta si está en esta lista; si no,
  usa el Site URL y el enlace del mail queda roto.
- **Email Templates**: pegar `supabase/templates/confirmation.html` en "Confirm signup"
  (asunto "Confirma tu cuenta de Kibo") y `supabase/templates/recovery.html` en
  "Reset password" (asunto "Crea una contraseña nueva para Kibo"). Las plantillas
  usan `token_hash`, así el enlace funciona aunque se abra en otro dispositivo.
  Con las plantillas por defecto también anda, pero solo en el mismo navegador.
- **Rate Limits**: con SMTP propio el límite de mails por hora se puede subir;
  30 por hora alcanza para empezar.

## 3. Turnstile (anti bots), cuando la versión ya esté en prod
1. Cloudflare > Turnstile > Add widget, dominio `usekibo.app` (y el de previews si
   se quiere probar ahí).
2. Vercel > Environment Variables (Production): `NEXT_PUBLIC_TURNSTILE_SITE_KEY` con la
   site key. Hace falta un deploy nuevo para que entre al bundle.
3. Supabase > Authentication > Attack Protection > Enable Captcha, proveedor
   Turnstile, con la secret key.

El orden importa: si el captcha se prende en Supabase antes de que la site key esté
en prod, nadie se puede registrar ni entrar con contraseña. Google y Passkey no
pasan por el captcha.

## Cosas a saber
- Si alguien se registra con un mail que ya entra con Google, Supabase responde
  igual que con uno nuevo (no revela que existe) y no manda mail. Esa persona puede
  usar "Olvidé mi contraseña" o Ajustes > Seguridad > Crear contraseña.
- Quien entra con Google puede sumar contraseña desde Ajustes > Seguridad.
- Los enlaces de los mails vuelven al dominio donde se pidieron (prod o preview).
  Prod y previews comparten el mismo proyecto de Supabase, así que una cuenta
  creada en un preview existe también en prod.
