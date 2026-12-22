import type { Release } from "@/features/changelog/types";

/**
 * Novedades visibles para el usuario, de la versión más nueva a la más vieja.
 * Textos en español y sin jerga técnica. Las versiones mayores a la de
 * `package.json` no se muestran hasta que se publiquen.
 */
export const RELEASES: Release[] = [
  {
    version: "1.0.0",
    date: "2026-12-22",
    title: "Kibo 1.0",
    new: [
      "Kibo sale de la beta: esta es su primera versión oficial. Gracias por acompañarnos desde el comienzo.",
    ],
    improvements: [
      "En Ajustes ves la versión de Kibo sin la etiqueta beta.",
      "Entrar con Passkey ya no aparece marcado como beta.",
    ],
  },
  {
    version: "0.21.0",
    date: "2026-12-22",
    title: "Divide por productos",
    new: [
      "Divide un gasto por productos: cargas lo que pidió cada uno y Kibo calcula cuánto le toca a cada amigo, con la propina incluida.",
      "Ahora puedes crear tu cuenta con tu mail y una contraseña, además de Google y Passkey.",
      "Si olvidas tu contraseña, te enviamos un mail para crear una nueva.",
      "Nueva pantalla de notificaciones: fíltralas por sin leer, cobros o pagos, y toca una para ver el detalle completo.",
    ],
    improvements: [
      "Confirma o rechaza el pago de un amigo directo desde la notificación.",
      "Cuando una notificación es de un gasto compartido, ves el total y cuánto te toca a ti.",
    ],
    fixes: [
      "Tocar una notificación ya no te saca de la pantalla antes de tiempo: abre su detalle y la marca como leída.",
    ],
  },
  {
    version: "0.20.0",
    date: "2026-12-15",
    title: "Kibo sin señal",
    new: [
      "Sin conexión ves tu último inicio guardado, así sabes cómo vas aunque no tengas señal.",
      "Registra un gasto o un ingreso sin conexión: queda guardado en tu celular y Kibo lo sube cuando vuelve la señal.",
      "En el inicio, la tarjeta Por subir te muestra lo que falta subir, y si algo falla puedes reintentar o descartarlo.",
    ],
    improvements: [
      "El inicio abre más rápido y muestra tu última copia mientras se actualiza.",
      "Kibo te avisa dentro de la app cuando te quedas sin conexión.",
    ],
  },
  {
    version: "0.19.0",
    date: "2026-12-15",
    title: "Un inicio nuevo",
    new: [
      "Nuevo inicio: tu balance del mes en una sola tarjeta, lo que tienes para revisar con tus amigos y en qué se te fue el dinero.",
      "Dividir un gasto es más fácil: eliges quiénes consumieron, tú incluido, y repartes en partes iguales, por porcentaje o por montos.",
      "Pagarle a un amigo empieza por el monto: todo lo que debes u otro monto, con su QR a mano.",
      "Kibo estrena boca y cachetes, y festeja contigo cuando quedas a mano con un amigo.",
      "En Android y en la computadora, mantén presionado el ícono de Kibo para ir directo a registrar, a tus movimientos o a Amigos.",
    ],
    improvements: [
      "Kibo te avisa cuando hay una versión nueva y la actualizas con un toque.",
      "Si usas Kibo en el celular desde el navegador, te invitamos a instalarla desde el inicio.",
      "Los avisos de cobros y pagos hablan con la voz de Kibo y te dicen qué pasó y qué hacer.",
      "En la bandeja de pagos queda claro qué espera tu confirmación y qué espera la de tu amigo.",
      "En iPhone y iPad, Kibo instalada abre con su propia pantalla de bienvenida.",
      "Los verdes y rojos del tema claro se leen mejor.",
    ],
    fixes: [
      "En Android, el ícono de las notificaciones ya no aparece como un cuadrado blanco.",
    ],
  },
  {
    version: "0.14.0",
    date: "2026-11-14",
    title: "QR de cobro",
    new: [
      "Sube el QR de tu banco desde Ajustes; quienes te deben lo ven al saldar la deuda.",
    ],
    fixes: [
      "Amigos vuelve a mostrar deudas y gastos compartidos sin error.",
    ],
  },
  {
    version: "0.12.0",
    date: "2026-10-07",
    title: "Kibo más rápida",
    improvements: [
      "La app instalada abre más rápido y se siente más fluida al volver.",
    ],
  },
  {
    version: "0.11.0",
    date: "2026-10-06",
    title: "Conoce a Kibo",
    new: [
      "Kibo, nuestra mascota, te acompaña en el dashboard y cambia de ánimo según cómo van tus finanzas.",
      "Nueva sección Reportes para ver tus gastos por período y categoría.",
      "Exporta tus transacciones a Excel o CSV desde Reportes.",
    ],
    improvements: [
      "Logo e ícono renovados con la carita de Kibo.",
      "Kibo aparece mientras algo carga, así sabes que está trabajando.",
    ],
    fixes: [
      "Los botones para clasificar gastos compartidos se ven bien de nuevo.",
    ],
  },
  {
    version: "0.10.0",
    date: "2026-10-05",
    new: [
      "Registra una deuda directo desde Amigos cuando pagaste por alguien.",
    ],
  },
  {
    version: "0.9.0",
    date: "2026-09-29",
    title: "Tus cuentas en Kibo",
    new: [
      "Crea y administra tus cuentas (ahorros, efectivo, bancos…) desde Ajustes → Cuentas.",
      "Al registrar un movimiento eliges de qué cuenta sale o entra el dinero.",
      "Puedes filtrar tus transacciones por cuenta; las antiguas aparecen como 'Sin cuenta'.",
      "Los filtros de Transacciones en el celular son más compactos: período, cuentas y categoría en chips con hojas desde abajo.",
      "Al entrar a Transacciones ves Este mes por defecto, con atajos (mes pasado, últimos 7/30 días) o un rango personalizado.",
      "Puedes combinar tipo, período, varias cuentas y categoría, y limpiar todo con un solo toque.",
      "Puedes ocultar o mostrar el balance del dashboard con un toque en el ícono del ojo.",
      "Kibo recuerda tu preferencia de visibilidad del balance en este dispositivo.",
    ],
    fixes: [
      "Si aún no tienes movimientos en el período, el dashboard ya no muestra una barra de ingresos y gastos al 50%.",
    ],
    improvements: [
      "Nueva bienvenida en el login: descubre qué puedes hacer con Kibo tocando los emojis flotantes.",
    ],
  },
  {
    version: "0.8.1",
    date: "2026-09-28",
    fixes: [
      "Las horas de tus transacciones ya se muestran en hora de Bolivia, sin adelantarse.",
    ],
  },
  {
    version: "0.8.0",
    date: "2026-09-27",
    title: "Entra con Passkey",
    new: [
      "Puedes iniciar sesión con una Passkey, sin escribir contraseña ni email.",
      "Desde Ajustes → Seguridad registras, renombras o eliminas tus Passkeys.",
      "Google sigue disponible como respaldo si pierdes el dispositivo.",
    ],
    improvements: [
      "El login con Passkey aparece marcado como beta mientras afinamos la experiencia.",
    ],
  },
  {
    version: "0.7.1",
    date: "2026-09-27",
    fixes: [
      "Los nombres de categorías y métodos de pago tienen un límite de caracteres para que no se desborden en la pantalla.",
      "Cada categoría admite un solo emoji como ícono.",
    ],
  },
  {
    version: "0.7.0",
    date: "2026-09-26",
    title: "Amigos en Kibo",
    new: [
      "Ahora puedes buscar a tus amigos por su @username y enviarles una solicitud.",
      "Acepta o rechaza solicitudes desde la nueva sección Amigos, con un aviso cuando tienes solicitudes pendientes.",
      "Divide un gasto con tus amigos: en tus movimientos queda solo tu parte y Kibo lleva la cuenta de quién le debe a quién.",
      "Marca cuando pagas o cobras una deuda y mira el saldo con cada amigo en la sección Amigos.",
      "Nueva sección Novedades en Ajustes para enterarte de lo nuevo en cada versión.",
    ],
    improvements: [
      "Kibo guarda y carga tus datos de forma más segura y rápida.",
    ],
  },
  {
    version: "0.6.0",
    date: "2026-09-26",
    title: "Instala Kibo fácilmente",
    new: [
      "Nueva sección Instalar app en Ajustes, con una guía paso a paso para tu celular o computadora.",
    ],
  },
  {
    version: "0.5.1",
    date: "2026-09-26",
    fixes: [
      "La barra de estado del iPhone vuelve a verse bien cuando usas Kibo instalada.",
    ],
  },
  {
    version: "0.5.0",
    date: "2026-09-26",
    title: "Kibo como app",
    new: [
      "Puedes instalar Kibo en tu pantalla de inicio y abrirla como cualquier otra app.",
    ],
  },
  {
    version: "0.4.0",
    date: "2026-09-26",
    new: [
      "Ajustes ahora muestra la versión de Kibo y que estamos en etapa beta.",
    ],
  },
];
