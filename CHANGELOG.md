## [1.1.2](https://github.com/NatxioDev/kibo-dev/compare/v1.1.1...v1.1.2) (2026-12-28)

### Bug Fixes

* **splits:** reach the shared expense detail from the transaction and the expenses list ([9b9de92](https://github.com/NatxioDev/kibo-dev/commit/9b9de92cd13b5253fd38484e0b2c981ebb7bf934))

## [1.1.1](https://github.com/NatxioDev/kibo-dev/compare/v1.1.0...v1.1.1) (2026-12-25)

### Bug Fixes

* **splits:** cleaner guest link page without the app top bar ([58e3928](https://github.com/NatxioDev/kibo-dev/commit/58e3928ebbf9f529906fa88900ea0414c97aa0e5))
* **splits:** keep ticket split sheet open while scrolling and keep its draft ([2f5ee9b](https://github.com/NatxioDev/kibo-dev/commit/2f5ee9b9d2621ef28d32ea6d5378c6e5b1a0c96e))

## [1.1.0](https://github.com/NatxioDev/kibo-dev/compare/v1.0.1...v1.1.0) (2026-12-23)

### Features

* **merchants:** add merchant signals and ranking for frequent merchants ([808798a](https://github.com/NatxioDev/kibo-dev/commit/808798a99299cb3d39ddbe6c1fc7a414e81cf90d))
* **merchants:** return the session user with merchant suggestions ([79d9d66](https://github.com/NatxioDev/kibo-dev/commit/79d9d66f40862e47dba7c9063be85cbaeef728e8))
* **splits:** add guests without a Kibo account to shared expenses ([f494140](https://github.com/NatxioDev/kibo-dev/commit/f494140dc78d9a565b06ba295046bb3147dd5452))
* **splits:** add guests without an account to the itemized split ([e337801](https://github.com/NatxioDev/kibo-dev/commit/e337801d306cdfeb9887d07f7fa46a147d25decb))
* **splits:** public guest link to pay or save the share in Kibo ([370ff98](https://github.com/NatxioDev/kibo-dev/commit/370ff986a8cbbb95e898bbd10efb19caa3057b7e))
* **splits:** share a link so each person marks their own items ([efccaae](https://github.com/NatxioDev/kibo-dev/commit/efccaae274e9ed0619f564508d30145564414bc7))
* **transactions:** suggest frequent merchants when adding an expense ([485611a](https://github.com/NatxioDev/kibo-dev/commit/485611ada8590ce60e81b19368fb05da476c9acb))

### Bug Fixes

* **ui:** avoid skeleton flash on fast page loads ([d3c22ac](https://github.com/NatxioDev/kibo-dev/commit/d3c22acc706263bf91b932564f1c824d7453fe2a))
* **ui:** draw small loaders as a plain arc ([bfba386](https://github.com/NatxioDev/kibo-dev/commit/bfba3868f17e4fe67d4b573a809e75905914feb7))
* **ui:** match loading skeletons to form and detail screens ([b84cbb5](https://github.com/NatxioDev/kibo-dev/commit/b84cbb51d840a1b9c2fba396285196aec299e020))

### Performance Improvements

* **ui:** show page content faster after the skeleton ([cbbe0c6](https://github.com/NatxioDev/kibo-dev/commit/cbbe0c62372a9a5b9c3ea3fc6c15a3215e7aaccc))

## [1.0.1](https://github.com/NatxioDev/kibo-dev/compare/v1.0.0...v1.0.1) (2026-12-22)

### Bug Fixes

* **auth:** ask to open Kibo in the browser inside in-app browsers ([07b8e9a](https://github.com/NatxioDev/kibo-dev/commit/07b8e9a27b43e8f42ce552186f8ba0e7165ca31c))

## [1.0.0](https://github.com/NatxioDev/kibo-dev/compare/v0.21.1...v1.0.0) (2026-12-22)

### ⚠ BREAKING CHANGES

* Kibo leaves beta. This is the first stable release, so
semantic-release bumps 0.21.1 to 1.0.0. No API or data changes.

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>

### Features

* release Kibo 1.0.0 out of beta ([5ca0687](https://github.com/NatxioDev/kibo-dev/commit/5ca0687090b221de8dee3eb7368bd40616303a41))

## [0.21.1](https://github.com/NatxioDev/kibo-dev/compare/v0.21.0...v0.21.1) (2026-12-22)

### Bug Fixes

* **ci:** confirmar con --yes el deploy de send-push ([3d2e15f](https://github.com/NatxioDev/kibo-dev/commit/3d2e15f9cd37dc05e1159c8061ddab7fbacd2373))

## [0.21.0](https://github.com/NatxioDev/kibo-dev/compare/v0.20.0...v0.21.0) (2026-12-22)

### Features

* **auth:** registro e inicio de sesión con mail y contraseña ([44170f1](https://github.com/NatxioDev/kibo-dev/commit/44170f1278fa87801e1b6980e42f5c38a61f6186))
* **notifications:** redesign notification center with filters and detail sheet ([3690507](https://github.com/NatxioDev/kibo-dev/commit/3690507aee024c01e598da41d6bd8b190ef65846))
* **splits:** adaptadores para elegir proveedor y modelo de lectura de tickets ([03168f9](https://github.com/NatxioDev/kibo-dev/commit/03168f995b6ab9f307e207dfdb8eca9fbf130015))
* **splits:** base del reparto por productos y límite semanal de fotos ([6c5e380](https://github.com/NatxioDev/kibo-dev/commit/6c5e380fc85d3f5a94fdd72c37be330184bbe936))
* **splits:** dividir un gasto por productos a mano ([1a58a9d](https://github.com/NatxioDev/kibo-dev/commit/1a58a9d19f61fc97557273b615b0c15f41a5e873))
* **splits:** leer la foto del ticket con límite semanal ([642683f](https://github.com/NatxioDev/kibo-dev/commit/642683ff1778a192cde32e9511ecb73264dfbcb8))

### Bug Fixes

* **auth:** enlaces de los mails vuelven al dominio donde se pidieron ([1636133](https://github.com/NatxioDev/kibo-dev/commit/1636133a26c82f49b7614bb0c6d6eb07c59454e2))
* **auth:** textos de Passkey que no asumen que entras con Google ([652fedf](https://github.com/NatxioDev/kibo-dev/commit/652fedf5f1dfff1afabc32ed66ac616c7bafbd04))
* **copy:** wording and agreement in the itemized split ([79814ca](https://github.com/NatxioDev/kibo-dev/commit/79814caa0349faa2eda4cd1b78ca83fa57790901))
* **splits:** registrar por qué falla la lectura del ticket ([af0055a](https://github.com/NatxioDev/kibo-dev/commit/af0055a5b413191551cd2495f6a8e6bdd95893d9))
* **splits:** tipo de la propina al cambiar cómo se reparte ([b4c3015](https://github.com/NatxioDev/kibo-dev/commit/b4c3015d2ddb788851c44292e1569f230a47f060))

## [0.20.0](https://github.com/NatxioDev/kibo-dev/compare/v0.19.0...v0.20.0) (2026-12-15)

### Features

* **inicio:** mostrar la copia guardada mientras carga ([e7892d8](https://github.com/NatxioDev/kibo-dev/commit/e7892d8b6505997cc3bf521659fc88fc4c0d3e66))
* **offline:** aviso de sin conexión dentro de la app ([ff434f6](https://github.com/NatxioDev/kibo-dev/commit/ff434f6a44d0396a8b9b29dc14e1765099948f8f))
* **offline:** borrar la copia del inicio al cerrar sesión ([8895a62](https://github.com/NatxioDev/kibo-dev/commit/8895a62bf45f44ae968dbdc679e8663c69347707))
* **offline:** guardar en el dispositivo una copia del inicio ([094f88e](https://github.com/NatxioDev/kibo-dev/commit/094f88ee6f6a2439b696e0cff509e57eaff5b462))
* **offline:** mostrar el último inicio en la pantalla sin conexión ([ef8bdc7](https://github.com/NatxioDev/kibo-dev/commit/ef8bdc7166a5d12353d24537d933aaa3ce27bb32))
* **offline:** registrar gastos sin conexión y subirlos al volver la señal ([efb2beb](https://github.com/NatxioDev/kibo-dev/commit/efb2bebf5001f58ac0ed519da599c1a5c1910079))
* **transactions:** crear un movimiento con un id del dispositivo sin duplicarlo ([85f95a6](https://github.com/NatxioDev/kibo-dev/commit/85f95a69952c2fcfab971923f9cde3eb6b79a9a7))

### Bug Fixes

* **offline:** cargar la tarjeta Por subir dentro del efecto ([229968f](https://github.com/NatxioDev/kibo-dev/commit/229968f0cc180ef733018feeaa1830ab38865d16))

### Performance Improvements

* **inicio:** abrir el inicio sin esperar consultas en cadena ([8a80d57](https://github.com/NatxioDev/kibo-dev/commit/8a80d57634440323bdfcbabbe4aae7e02c74bf9a))

## [0.19.0](https://github.com/NatxioDev/kibo-dev/compare/v0.18.0...v0.19.0) (2026-12-15)

### Features

* **dashboard:** rediseño del home (opción D) ([48be471](https://github.com/NatxioDev/kibo-dev/commit/48be471633a72ee93012b8584ee1b8935266a27e)), closes [#17773a](https://github.com/NatxioDev/kibo-dev/issues/17773a) [#b8261c](https://github.com/NatxioDev/kibo-dev/issues/b8261c)
* **install:** invitar a instalar Kibo desde el inicio en celulares ([ee4de71](https://github.com/NatxioDev/kibo-dev/commit/ee4de71f110add75ccc5ebe01c64430386ca1e57))
* **mascota:** boca bicolor, cachetes y estado celebrando ([b39fd00](https://github.com/NatxioDev/kibo-dev/commit/b39fd0087e6c227bbc52637ba2a7f69d5440d0d7))
* **mascota:** escenas te kibearon y cuentas claras ([e864823](https://github.com/NatxioDev/kibo-dev/commit/e864823a9035d105e770a68ff600b7b68e78425a))
* **notifications:** textos con la voz de Kibo ([24eeb6b](https://github.com/NatxioDev/kibo-dev/commit/24eeb6bb34f12fb489c41a08a90bc7332a6185eb))
* **push:** reintentos con pg_cron, retención y deploy de send-push por CI ([c441313](https://github.com/NatxioDev/kibo-dev/commit/c441313651aa67e677771406da8fe0e29f0ca930))
* **pwa:** atajos del ícono para registrar, movimientos y amigos ([b3bb864](https://github.com/NatxioDev/kibo-dev/commit/b3bb86487ad5214de3e70a4300e25dbdd802c2a2))
* **pwa:** avisar cuando hay una versión nueva ([9b8a52b](https://github.com/NatxioDev/kibo-dev/commit/9b8a52bac5f0dda883bde01fb2a97b53b45eb3b8))
* **pwa:** pantallas de arranque para iPhone y iPad ([5cc4c44](https://github.com/NatxioDev/kibo-dev/commit/5cc4c44a3d407b9d689b2519862c013c747dfc7a))
* **splits:** dividir en una hoja con iguales, porcentaje o montos ([87046ad](https://github.com/NatxioDev/kibo-dev/commit/87046ad696ce2ec29b45771760156b9ed745d6b7))
* **splits:** hoja de pagar con el monto primero y el QR compacto ([b545fde](https://github.com/NatxioDev/kibo-dev/commit/b545fded36fcbda45fe9796ba085a29eb8be51c3))

### Bug Fixes

* **brand:** badge monocromo, ícono de notificación y Kibo en la pantalla sin conexión ([60673f9](https://github.com/NatxioDev/kibo-dev/commit/60673f972ae71682f2d5c1396b1ad45cd8af681b))
* **mascota:** rellena la boca de durmiendo ([09d243e](https://github.com/NatxioDev/kibo-dev/commit/09d243e6c68cfdec7a24a66004887b5ac8400989))
* **payment-qr:** programar el cron diario de purga en Vercel ([2afa0ae](https://github.com/NatxioDev/kibo-dev/commit/2afa0ae146b20d50f38ab9c0e16b0b2fd6e688c6))
* **splits:** textos de la bandeja de pagos en tú y sin errores ([800a495](https://github.com/NatxioDev/kibo-dev/commit/800a4956ee13b799425da6b39738457dfeafb082))
* **transactions:** no pasar el selector de fecha como dato del render ([6e651a9](https://github.com/NatxioDev/kibo-dev/commit/6e651a9beca04a9a2f2447d14d85784ee36053e4))

## [0.18.0](https://github.com/NatxioDev/kibo-dev/compare/v0.17.0...v0.18.0) (2026-12-14)

### Features

* **friends:** abrir el pago en una hoja ([63ea0e7](https://github.com/NatxioDev/kibo-dev/commit/63ea0e7881dfadef337969b804a54eba749b105f))

### Bug Fixes

* **deps:** actualizar next a 16.5.1 y zod a 4.6.7 ([eb79f54](https://github.com/NatxioDev/kibo-dev/commit/eb79f5417f7010a6bd2511cb85956a9d04e10796))

## [0.17.0](https://github.com/NatxioDev/kibo-dev/compare/v0.16.0...v0.17.0) (2026-12-13)

### Features

* **analytics:** add Microsoft Clarity in production ([a05f2cc](https://github.com/NatxioDev/kibo-dev/commit/a05f2cc58ad045d734a1cfc3c15f9f6bbc4f571d))

## [0.16.0](https://github.com/NatxioDev/kibo-dev/compare/v0.15.0...v0.16.0) (2026-12-01)

### Features

* deep link tras login, cuentas ajenas y mejoras de QR ([4eebb32](https://github.com/NatxioDev/kibo-dev/commit/4eebb3206c7479b301f32d90c2a8887b082228d9))
* **friends:** add pending payments inbox and shared expenses list ([4558420](https://github.com/NatxioDev/kibo-dev/commit/4558420e14a39a75271492b05cf717d3dd4de502))
* **friends:** filtrar deudas por saldo (KIBO-138) ([53edcb4](https://github.com/NatxioDev/kibo-dev/commit/53edcb49de3268e08a09c9fcf85cd1c5e132fdd8))
* **friends:** mostrar saldo con color y ordenar por deuda (KIBO-133) ([4a4d419](https://github.com/NatxioDev/kibo-dev/commit/4a4d4195b5eae9dbfb944e252c32cc1cba64c54f))
* **friends:** mostrar solicitudes recibidas arriba de /friends (KIBO-132) ([8f227e5](https://github.com/NatxioDev/kibo-dev/commit/8f227e518def9dd759a02872d13306f7f3d7b57d))
* **ux:** arreglos de seguimiento y categorías en grilla (KIBO-127) ([bf283f8](https://github.com/NatxioDev/kibo-dev/commit/bf283f88f11e891339f9fedbbb73b2cf196924b6))
* **ux:** quick wins de formularios, amigos y deudas ([d8b462e](https://github.com/NatxioDev/kibo-dev/commit/d8b462e47293273bd39b83419f8684c697d8df91))

### Bug Fixes

* **friends:** el historial siempre abre el detalle (KIBO-137) ([bfe145e](https://github.com/NatxioDev/kibo-dev/commit/bfe145e7cb62ead2aabcc6b4362bf5e80a10158c))
* **transactions:** mostrar todas las categorias en desktop (KIBO-105) ([3fc2f53](https://github.com/NatxioDev/kibo-dev/commit/3fc2f53a9422193ac4905823aa5d2d2975951585))

## [0.15.0](https://github.com/NatxioDev/kibo-dev/compare/v0.14.0...v0.15.0) (2026-11-18)

### Features

* add settlements notifications ([7442102](https://github.com/NatxioDev/kibo-dev/commit/7442102018ff9a848d48a0d5780882d2c4b48160))
* **debts:** add notifications for debts ([64453c9](https://github.com/NatxioDev/kibo-dev/commit/64453c90cc02c5ac1372d250f9e6cfd93dc528c7))
* **notification:** add notification suscription ([2f242ea](https://github.com/NatxioDev/kibo-dev/commit/2f242ea058cc36ecb5ad8979d27efb41f7246d16))
* **notification:** add push notifications ([549d7b6](https://github.com/NatxioDev/kibo-dev/commit/549d7b6397254b395de11bf399defe91f386f33f))
* **notify:** create supabase events ([e9fdbd7](https://github.com/NatxioDev/kibo-dev/commit/e9fdbd79227fa6372ed43f834b6c146462bbd681))

## [0.14.0](https://github.com/NatxioDev/kibo-dev/compare/v0.13.0...v0.14.0) (2026-11-17)

### Features

* **terms:** add the public terms and conditions page ([e6778e2](https://github.com/NatxioDev/kibo-dev/commit/e6778e20c9ddc2908ca7a4cc847eb1c839b161ed))

## [0.13.0](https://github.com/NatxioDev/kibo-dev/compare/v0.12.0...v0.13.0) (2026-11-17)

### Features

* **notifications:** foundation del notification center (KIBO-97) ([78e4451](https://github.com/NatxioDev/kibo-dev/commit/78e44515941c0b45262ef89249fdab25b4b6d26e))
* **payment-qr:** store one bank QR per user ([1260efe](https://github.com/NatxioDev/kibo-dev/commit/1260efe877bfef8a3f70f3dbadce26a33b95feb9))

### Bug Fixes

* **friends:** estrechar ServiceResult al mostrar alert de splits ([dd75a0e](https://github.com/NatxioDev/kibo-dev/commit/dd75a0e899f9a9493e46c258c32dc335294a531b))
* **splits:** restaurar grant de can_read_shared_expense ([3be9adc](https://github.com/NatxioDev/kibo-dev/commit/3be9adca1c17261db0c563dc3c871f6547f4cca4))

## [0.12.0](https://github.com/NatxioDev/kibo-dev/compare/v0.11.0...v0.12.0) (2026-10-07)

### Features

* **pwa:** add Serwist service worker with instant launch shell ([d5bb080](https://github.com/NatxioDev/kibo-dev/commit/d5bb0808e412f653a5dcdb19f4ad79dcab451553))

## [0.11.0](https://github.com/NatxioDev/kibo-dev/compare/v0.10.0...v0.11.0) (2026-10-06)

### Features

* **auth:** use the Kibo loader on sign-in and show it full screen on redirect ([3db8822](https://github.com/NatxioDev/kibo-dev/commit/3db882225af634806d7a8f7f60705d41a5f49aee))
* **brand:** regenerate brand assets and favicon with the v3 mascot face ([313bb10](https://github.com/NatxioDev/kibo-dev/commit/313bb1043bd209b0e77c20f0f115038dab9a8520))
* **brand:** use the v3 mascot face as the o in the Kibo logo ([785be0a](https://github.com/NatxioDev/kibo-dev/commit/785be0ade78248de10f31cd9774350b381d2c299))
* **dashboard:** show Kibo mood from balance and recent signals ([34700e6](https://github.com/NatxioDev/kibo-dev/commit/34700e65b62e6102e3fcf44fc27b7f7dad2320fb))
* implement KIBO-29 reportes screen ([fddbf7f](https://github.com/NatxioDev/kibo-dev/commit/fddbf7fde229cfba5c989a59f2bcd6085e65385a))
* **mascot:** add expressive states that calm down to idle after two cycles ([1dc29b0](https://github.com/NatxioDev/kibo-dev/commit/1dc29b0700847292d3c1245ddd9f592ba3de51c1))
* **mascot:** add KiboLoader with screen and compact variants ([15e9174](https://github.com/NatxioDev/kibo-dev/commit/15e9174f665e24b6c4f249c4e04bd5ce304a59d8))
* **mascot:** add KiboMascot with idle, feliz, durmiendo and pensando states ([9a28aaa](https://github.com/NatxioDev/kibo-dev/commit/9a28aaa00aad1a1d3f6f1f0973f1f0198fd44016))
* **mascot:** animate eye shapes with motion for Safari support ([cd8fb51](https://github.com/NatxioDev/kibo-dev/commit/cd8fb51b7b42ae68a2dfbec955f513f9641b9abc))
* **mascot:** compute mascot signals from recent transactions ([5e9db58](https://github.com/NatxioDev/kibo-dev/commit/5e9db585596cd3f78e7a2fa6288b1ccfbdb857bc))
* **mascot:** select dashboard mood from balance and signals ([6204f0d](https://github.com/NatxioDev/kibo-dev/commit/6204f0da2b7df524b94b982caaa6c2602fdde8ad))
* **mascot:** sleep in empty lists, wink on confirmations, think on export ([c97fe29](https://github.com/NatxioDev/kibo-dev/commit/c97fe291838b24ab5d9c508022650992152d8db2))
* **mascot:** swirl eyes for the dizzy state ([330c4dc](https://github.com/NatxioDev/kibo-dev/commit/330c4dc85aefde5c4aa71d32e8e08f6d004ad0ee))
* **reports:** move transactions export to reportes screen ([e82e357](https://github.com/NatxioDev/kibo-dev/commit/e82e35756d05650dc9df9d5962b65d55afc74772))
* **seo:** add Open Graph and Twitter cards with the Kibo mascot and logo ([b9805de](https://github.com/NatxioDev/kibo-dev/commit/b9805ded71c9cca2a2b9881eb8ac84e2e262b2b2))
* **transactions:** add keyset-paginated listPage to transaction repository ([39c3254](https://github.com/NatxioDev/kibo-dev/commit/39c3254bb4420bf00931b7bdb9feb5ab2031705c))
* **transactions:** export transactions to CSV and XLSX (KIBO-30) ([06954e7](https://github.com/NatxioDev/kibo-dev/commit/06954e790d73d76207cb35698e05b6b9134b202b))
* **ui:** add loading state to Button with the compact Kibo loader ([c04c5b4](https://github.com/NatxioDev/kibo-dev/commit/c04c5b4ae821d7eeaecee3be7dd2e2184108b9e0))
* **ui:** show the Kibo loader while loading passkeys and searching friends ([1f06f27](https://github.com/NatxioDev/kibo-dev/commit/1f06f2799b14c975ee63fa10b96db1090c49639a))
* **ui:** use the Kibo loader in exports, filters and form submits ([52cc4e7](https://github.com/NatxioDev/kibo-dev/commit/52cc4e7b34015889acd7ff9ddf8efa64b84036a4))
* **welcome:** animate Kibo in the login logo ([d622527](https://github.com/NatxioDev/kibo-dev/commit/d622527f739bc19670195b04fcee8adaab11e553))

### Bug Fixes

* **auth:** say 'Iniciando sesión con Google' while redirecting ([f2cfa2a](https://github.com/NatxioDev/kibo-dev/commit/f2cfa2aa0c275e80862b214bfa966976e759bab1))
* **friends:** unclassified button options style ([9d4dc6d](https://github.com/NatxioDev/kibo-dev/commit/9d4dc6dc4450ac1026a6dd1046e1bba85ef5cc89))

## [0.10.0](https://github.com/NatxioDev/kibo-dev/compare/v0.9.1...v0.10.0) (2026-10-05)

### Features

* **transactions:** add preset option for debt handling in transaction forms ([ffe24fd](https://github.com/NatxioDev/kibo-dev/commit/ffe24fd4348586e3596523f23c92417ffc4be2f9))

## [0.9.1](https://github.com/NatxioDev/kibo-dev/compare/v0.9.0...v0.9.1) (2026-10-03)

### Bug Fixes

* **dashboard:** function for default date time range ([7fc6426](https://github.com/NatxioDev/kibo-dev/commit/7fc6426519033e53e47c2afe2a9ee5fc2e45696a))
* **dashboard:** set last three months as default date range ([aacc32c](https://github.com/NatxioDev/kibo-dev/commit/aacc32ceedd1ac72a8c85ad95fe2f478af848d5b))

## [0.9.0](https://github.com/NatxioDev/kibo-dev/compare/v0.8.1...v0.9.0) (2026-09-29)

### Features

* **accounts:** modelar cuentas y asociarlas a transacciones (KIBO-72) ([7ad3e5d](https://github.com/NatxioDev/kibo-dev/commit/7ad3e5d0147584bdb1b15efdf0715070c90fa4b0))
* **accounts:** pulir registro con cuentas y sugerencias completas ([b43033a](https://github.com/NatxioDev/kibo-dev/commit/b43033a4996f4e8e7f7f6e45746bf31823ccd71b))
* **dashboard:** allow hiding balance with eye toggle ([7fb9dca](https://github.com/NatxioDev/kibo-dev/commit/7fb9dcaea254e30e533bdad69b1e2f5278de94fc))
* **login:** experiencia de bienvenida con emojis de funcionalidades ([caf4f24](https://github.com/NatxioDev/kibo-dev/commit/caf4f243979af8f8f11164bdc7906417c4da1773))
* **transactions:** filtro por rango de fechas en /transactions (KIBO-23) ([551ea2d](https://github.com/NatxioDev/kibo-dev/commit/551ea2de2d31f4567e3291f04c77d02e74211abf))
* **transactions:** filtros compactos para mobile (KIBO-77) ([b67180a](https://github.com/NatxioDev/kibo-dev/commit/b67180a36b27e6305ee1e117ec4f3eff7c3783fc))
* **transactions:** filtros más claros con contador y limpiar ([1adedce](https://github.com/NatxioDev/kibo-dev/commit/1adedce11eb48a72279c6deb1313111b4a09395c))

### Bug Fixes

* **dashboard:** center balance visibility eye with label ([b6ca96c](https://github.com/NatxioDev/kibo-dev/commit/b6ca96ca54dc663e6a284b600ae197b799ee5ea8))
* **dashboard:** ocultar barra de ingresos vs gastos sin movimientos ([7e4418c](https://github.com/NatxioDev/kibo-dev/commit/7e4418c26cd3173fab95370051caff23ab3495ee))
* replace curly quotes with straight quotes in releases.ts ([15ac330](https://github.com/NatxioDev/kibo-dev/commit/15ac33060bd827265eea1c9a4863940205308405))
* **transactions:** conservar cuenta inactiva al editar movimientos ([13dd075](https://github.com/NatxioDev/kibo-dev/commit/13dd075ceedcc0e38506e0c00d2d76650a43ce8c))
* **transactions:** no filtrar por cuenta cuando se eligen todas ([39133f4](https://github.com/NatxioDev/kibo-dev/commit/39133f4fec2524c8bcf9347282b58c52d124307d))

## [0.8.1](https://github.com/NatxioDev/kibo-dev/compare/v0.8.0...v0.8.1) (2026-09-28)

### Bug Fixes

* **transactions:** mostrar horas en America/La_Paz ([bf7b96a](https://github.com/NatxioDev/kibo-dev/commit/bf7b96af0edfdd6edae0af9bab73b2ce3238a3f4))

## [0.8.0](https://github.com/NatxioDev/kibo-dev/compare/v0.7.1...v0.8.0) (2026-09-27)

### Features

* **auth:** add Passkeys (WebAuthn) login and management ([037d98a](https://github.com/NatxioDev/kibo-dev/commit/037d98a81dc50892c2db3e32f5549b883c0bfc21))

### Bug Fixes

* **auth:** replace Passkey login icon with a clear key glyph ([5533c0d](https://github.com/NatxioDev/kibo-dev/commit/5533c0daf45e198044779e30749ab7621d219990))

## [0.7.1](https://github.com/NatxioDev/kibo-dev/compare/v0.7.0...v0.7.1) (2026-09-27)

### Bug Fixes

* **categories:** allow only a single emoji as category icon ([83c3a63](https://github.com/NatxioDev/kibo-dev/commit/83c3a639a2244f5c462cc7aca09aa7c09d1569f4))
* **settings:** limit category and payment method name length ([ee18c81](https://github.com/NatxioDev/kibo-dev/commit/ee18c810f81b8845aa9889e19c88100b3bcc825b))

## [0.7.0](https://github.com/NatxioDev/kibo-dev/compare/v0.6.0...v0.7.0) (2026-09-27)

### Features

* **changelog:** sección Novedades y aviso de versión (CUC-60) ([bab2025](https://github.com/NatxioDev/kibo-dev/commit/bab20256912801fd9747b01a76a3e1cf414191d0))
* **friends:** amigos por [@username](https://github.com/username) (CUC-19) para v0.7.0 ([#55](https://github.com/NatxioDev/kibo-dev/issues/55)) ([ab0d750](https://github.com/NatxioDev/kibo-dev/commit/ab0d750762c5e229ec765671c158e987bd6dec67))
* **splits:** gastos compartidos y deudas entre amigos (CUC-61) ([efbcac0](https://github.com/NatxioDev/kibo-dev/commit/efbcac08ec82ee554a93bafc2ed715f7772e4919))

## [0.6.0](https://github.com/NatxioDev/kibo-dev/compare/v0.5.1...v0.6.0) (2026-09-26)

### Features

* **settings:** add install app section with per-device PWA guides ([bffaf16](https://github.com/NatxioDev/kibo-dev/commit/bffaf16e04fe59a731f4d93d0f292fb543c6302d))

## [0.5.1](https://github.com/NatxioDev/kibo-dev/compare/v0.5.0...v0.5.1) (2026-09-26)

### Bug Fixes

* keep default iOS status bar style in standalone mode ([c595d08](https://github.com/NatxioDev/kibo-dev/commit/c595d083b1d11aeae50df85d1140d47c177d408f))

## [0.5.0](https://github.com/NatxioDev/kibo-dev/compare/v0.4.0...v0.5.0) (2026-09-26)

### Features

* make app installable as a PWA ([16ff852](https://github.com/NatxioDev/kibo-dev/commit/16ff8529f169b68875d94252fbedea4faba98eda))

## [0.4.0](https://github.com/NatxioDev/kibo-dev/compare/v0.3.0...v0.4.0) (2026-09-26)

### Features

* show beta stage next to app version and add founder badge dream ([6eddc5b](https://github.com/NatxioDev/kibo-dev/commit/6eddc5b511cfba921cab789387f9301e85780404))

## [0.3.0](https://github.com/NatxioDev/kibo-dev/compare/v0.2.3...v0.3.0) (2026-09-26)

### Features

* implementar nuevo logo de marca Kibo ([14485f6](https://github.com/NatxioDev/kibo-dev/commit/14485f6f274588c08c7ca3e7ea1bf2efa72edb85))

## [0.2.3](https://github.com/NatxioDev/kibo-dev/compare/v0.2.2...v0.2.3) (2026-09-26)

### Bug Fixes

* **transactions:** group thousands in the amount input while typing ([ea42136](https://github.com/NatxioDev/kibo-dev/commit/ea42136ddd93311b6495c8c693509dfb2c641be5))

## [0.2.2](https://github.com/NatxioDev/kibo-dev/compare/v0.2.1...v0.2.2) (2026-09-26)

### Bug Fixes

* **transactions:** limit merchant and note length ([b08d02b](https://github.com/NatxioDev/kibo-dev/commit/b08d02b2c9d52258faf162ed729b88ea97c2529a))

## [0.2.1](https://github.com/NatxioDev/kibo-dev/compare/v0.2.0...v0.2.1) (2026-09-26)

### Bug Fixes

* **transactions:** add Money/Currency value objects for currency separators ([06c4002](https://github.com/NatxioDev/kibo-dev/commit/06c40024cf710cf837d513641a71bc5d30ddbb91))

## [0.2.0](https://github.com/NatxioDev/kibo-dev/compare/v0.1.0...v0.2.0) (2026-09-26)

### Features

* **ui:** liquid glass redesign and per-category colors ([dd85131](https://github.com/NatxioDev/kibo-dev/commit/dd851317787d383c12e065f68ec1d888f639768e))

## [0.1.0](https://github.com/NatxioDev/kibo-dev/compare/v0.0.5...v0.1.0) (2026-09-25)

### Features

* **auth:** login con Google y perfil con username unico ([7460912](https://github.com/NatxioDev/kibo-dev/commit/74609123dcf1677118d8df2144a9f9213bd381b7))
* **auth:** login con Google y perfil con username unico ([8d48437](https://github.com/NatxioDev/kibo-dev/commit/8d48437f0123da169cc305265a857ab8b69e0a80))
* refactor application structure to implement clean architecture ([fe41d92](https://github.com/NatxioDev/kibo-dev/commit/fe41d92e728580e5a200c8a95d06cba360c3948b))
* refactor application structure to implement Clean Architecture, ([c91b609](https://github.com/NatxioDev/kibo-dev/commit/c91b609f876c4b6568783ec0c7990eca69157bab))

### Bug Fixes

* **ci:** pin conventionalcommits preset to v9 for semantic-release compatibility ([562a093](https://github.com/NatxioDev/kibo-dev/commit/562a093b645f54f11c9b67aa79de9236d6e3f223))
